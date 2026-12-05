'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path='../juego/rules/dnd/';
const D=require(path+'fh-dnd-combat'),M=require(path+'fh-dnd-creator-model'),T=require(path+'fh-dnd-rules-strings'),P=require(path+'fh-dnd-participants'),S=require(path+'fh-dnd-spell-actions');
const {input}=require('./dnd-progression.test.cjs');
function wizard(invocation){
 const b=input('wizard',4);b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation}}};return M.create(b,T).character;
}
test('Mente sobrenatural: ventaja sólo al mantener concentración al recibir daño',()=>{
 const p=wizard('eldritch-mind'),control=wizard('eldritch-sight');
 const use=x=>{x.spellcasting.concentration={spellId:'detect-magic',actionId:'detect',targets:['player']};let i=0;return D.resolveDamage(x,[{type:'force',amount:1}],{random:()=>i++?0.95:0}).target;};
 assert.ok(use(p).spellcasting.concentration);assert.equal(use(control).spellcasting.concentration,null);
 assert.equal(D.savingThrow(p,'con',10,{random:()=>0}).success,false);
});
test('Una invocación que especifica sólo sobre sí no puede beneficiar a otro participante',()=>{
 const p=wizard('armor-of-shadows');
 const state=P.place(D.initialState(p),{id:'ally',species:'goblin',relation:'ally',position:{floor:0,x:2,z:2}},{canOccupy:()=>true});
 const request={actorId:'player',id:'armor',revision:state.revision,spellId:'mage-armor',origin:'feat:eldritch-adept',targetId:'ally',now:100,targetConfirmed:true,components:{verbal:true,somatic:true}};
 assert.throws(()=>S.castSceneMagic(state,request,{dm:true}),/DND_INVOCATION_ARMOR/);
 const n=S.castSceneMagic(state,{...request,targetId:'player'},{dm:true});
 const sheet=require(path+'fh-dnd-sheet');
 assert.equal(sheet.effectiveArmorClass(n.player),15);assert.equal(S.expireInvocations(n,580),true);assert.equal(sheet.effectiveArmorClass(n.player),12);
});
function scene(){
 const p=wizard('eldritch-sight');
 const F=require(path+'fh-dnd-feats');
 p.features.feats.push(F.resolve({id:'drow-high-magic'},{race:{speciesId:'elf',subraceId:'drow'},classId:p.classId,scores:p.abilities}));
 return P.place(D.initialState(p),{id:'ally',species:'goblin',relation:'ally',position:{floor:0,x:2,z:2}},{canOccupy:()=>true});
}
function cast(s,spellId,id,extra={}){
 return S.castSceneMagic(s,{actorId:'player',targetId:spellId==='detect-magic'?'player':'ally',spellId,id,revision:s.revision,
  origin:'feat:drow-high-magic',targetConfirmed:true,innate:true,distance:5,visible:true,now:100,
  components:{verbal:true,somatic:true,material:true},...extra},{dm:true,random:extra.random||(()=>0)});
}
test('Detectar magia a voluntad distingue presencia, aura que se ve, muros y duración',()=>{
 let s=scene();s=S.recordSceneMagic(s,{id:'charm',targetId:'ally',name:'charm-person',school:'enchantment',level:1},true);
 s=cast(s,'detect-magic','detect');
 const read=(data,more={})=>S.senseSceneMagic(s,{now:100,context:()=>({distance:30,visible:false,barriers:[],...data}),...more});
 assert.equal(read({}),true);assert.deepEqual(read({},{aura:true}),[]);
 assert.equal(read({visible:true},{aura:true})[0].school,'enchantment');
 assert.equal(read({distance:30.1}),false);
 assert.equal(read({barriers:[{material:'stone',inches:11}]}),true);
 assert.equal(read({barriers:[{material:'stone',inches:12}]}),false);
 assert.equal(read({barriers:[{material:'wood',inches:35}]}),true);
 assert.equal(read({barriers:[{material:'lead',inches:.001}]}),false);
 assert.throws(()=>read({},{now:110}),/DND_SCENE_DETECT/);
 s=cast(s,'detect-magic','detect-again',{now:111});assert.equal(s.player.spellcasting.concentration.expires,121);
});
test('Disipar magia no borra magia inherente; acaba nivel bajo y exige CAR sin competencia para nivel alto',()=>{
 let s=scene();
 for(const [id,level]of [['low',3],['high',4],['item',null]])s=S.recordSceneMagic(s,{id,targetId:'ally',name:id,level},true);
 const fail=cast(s,'dispel-magic','dispel-low',{random:()=>.6});
 assert.deepEqual(fail.lastSpell.scene.results.map(x=>[x.id,x.ended]),[['low',true],['high',false]]);
 assert.deepEqual(fail.sceneMagic.map(e=>e.id),['high','item']);
 assert.throws(()=>cast(fail,'dispel-magic','spent'),/DND_SPELL_SLOT/);
 const ok=cast(s,'dispel-magic','dispel-high',{random:()=>.75,effectId:'high'});
 assert.deepEqual(ok.lastSpell.scene.results.map(x=>[x.id,x.ended]),[['high',true]]);
 assert.deepEqual(ok.sceneMagic.map(e=>e.id),['low','item']);
});
test('Levitar tiene alcance y límite de peso, salvación de CON, duración y descenso',()=>{
 const s=scene(),r={weightLb:180,willing:true,feet:15};
 assert.throws(()=>cast(s,'levitate','heavy',{...r,weightLb:501}),/DND_SCENE_TARGET/);
 assert.throws(()=>cast(s,'levitate','far',{...r,distance:61}),/DND_SCENE_TARGET/);
 const n=cast(s,'levitate','lift',r);
 assert.deepEqual(S.liftInfo(n,'ally',101),{owner:'player',feet:15,expires:110});
 assert.equal(S.liftInfo(n,'ally',110),null);
 assert.equal(S.liftInfo(S.shiftLift(n,{id:'ally',now:101,delta:-15,confirmed:true}),'ally',101).feet,0);
 const resisted=cast(s,'levitate','save',{...r,willing:false,random:()=>.99});
 assert.equal(resisted.lastSpell.scene.save.success,true);
 assert.equal(S.liftInfo(resisted,'ally',101),null);
 assert.throws(()=>cast(resisted,'levitate','spent',r),/DND_SPELL_SLOT/);
});
test('Un objeto no mágico puede levitar, pero no genera aura antes del lanzamiento',()=>{
 let s=scene(),m={id:'vase',name:'Vasija',targetId:'prop',point:{x:2,z:3,floor:0},mundane:true};
 s=S.recordSceneMagic(s,m,true);assert.deepEqual(S.sceneEffects(s,100),[]);
 s=cast(s,'levitate','object',{targetId:'prop:vase',weightLb:55,willing:true});
 assert.equal(S.liftInfo(s,'prop:vase',100).feet,20);
 const hit=S.sceneEffects(s,100)[0];assert.deepEqual(hit.point,m.point);
 s=cast(s,'dispel-magic','remove-object-lift',{targetId:'prop:vase',effectId:hit.id});
 assert.equal(S.liftInfo(s,'prop:vase',100),null);assert.equal(S.propAt(s,'prop:vase').name,'Vasija');
});
test('Adepto sobrenatural: otro nivel permite cambiar la invocación y retirar su competencia',()=>{
 const b=input('wizard',4);b.skills=['arcana','history'];
 b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'beguiling-influence'}}};
 const p=M.create(b,T).character;assert.ok(p.skillProficiencies.includes('deception'));
 const n=structuredClone(b),c=input('wizard',5).progression.choices;n.progression.level=5;n.progression.choices={...c,adeptInvocation:'eldritch-mind'};
 const Q=require(path+'fh-dnd-progression');const after=Q.advance(p,n,T);
 assert.equal(after.features.feats[0].invocation,'eldritch-mind');assert.ok(!after.skillProficiencies.includes('deception'));
 const F=require(path+'fh-dnd-feats');
 assert.ok(!F.invocationOptions('wizard',20,{cantrips:['eldritch-blast']}).includes('agonizing-blast'));
 assert.ok(!F.invocationOptions('warlock',5,{cantrips:[]}).includes('agonizing-blast'));
 assert.ok(F.invocationOptions('warlock',5,{cantrips:['eldritch-blast']}).includes('agonizing-blast'));
});
test('Vigor infernal ofrece conservar el total existente o usar su propio total',()=>{
 const p=wizard('fiendish-vigor');p.temporaryHp=9;const s=D.initialState(p);
 const go=replace=>S.castSceneMagic(s,{actorId:'player',targetId:'player',origin:'feat:eldritch-adept',spellId:'false-life',id:'vigor',revision:s.revision,
  now:100,targetConfirmed:true,components:{verbal:true,somatic:true}},{dm:true,random:()=>0,chooseTemporaryHp:()=>replace});
 const keep=go(false);assert.equal(keep.player.temporaryHp,9);assert.equal(S.expireInvocations(keep,160),false);
 const r=go(true);assert.equal(r.player.temporaryHp,5);assert.equal(S.expireInvocations(r,160),true);assert.equal(r.player.temporaryHp,0);
});
test('Visión del diablo sólo cambia oscuridad y llega a 120 ft; ojos leen escritura visible',()=>{
 const p=wizard('devils-sight');for(const light of ['dark','magical-dark'])assert.equal(S.invocationSight(p,{light,distance:120}),true);
 assert.equal(S.invocationSight(p,{light:'dim',distance:10}),false);assert.equal(S.invocationSight(p,{light:'dark',distance:120.1}),false);
 const e=D.initialState(wizard('eyes-of-rune-keeper'));
 assert.throws(()=>S.transcribeWriting(e,{original:'Runa',meaning:'Paso',confirmed:true}),/DND_INVOCATION_RUNES/);
 assert.equal(S.transcribeWriting(e,{original:'Runa',meaning:'Paso',visible:true,confirmed:true}).player.invocationWriting.meaning,'Paso');
});
test('Descarga agonizante agrega CAR a cada impacto y Lanza sobrenatural da 300 ft',()=>{
 const b=input('warlock',4);b.progression.choices.cantrips=['eldritch-blast',...b.progression.choices.cantrips.filter(x=>x!=='eldritch-blast')].slice(0,b.progression.choices.cantrips.length);
 b.progression.choices.invocations=['eldritch-spear','repelling-blast'];b.abilities={str:8,dex:14,con:13,int:12,wis:10,cha:15};b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'agonizing-blast'}}};
 const p=M.create(b,T).character;assert.equal(S.attackRange(p,'eldritch-blast').feet,300);
 const s=P.place(D.initialState(p),{id:'enemy',species:'ogre',relation:'hostile',position:{floor:0,x:2,z:2}},{canOccupy:()=>true});
 const rolls=[.85,0],n=S.cast(s,{actorId:'player',id:'blast',revision:s.revision,spellId:'eldritch-blast',targets:['enemy'],
  targetConfirmed:true,components:{verbal:true,somatic:true}},{random:()=>rolls.shift()??0});
 assert.equal(n.lastSpell.events[0].damage,4);assert.equal(n.lastSpell.events[0].repelling,true);
});
test('Mirada de dos mentes exige humanoide dispuesto y cobra las acciones; sin vista prestada hay desventaja',()=>{
 let s=D.initialState(wizard('gaze-of-two-minds'));
 s=P.place(s,{id:'subject',species:'goblin',relation:'ally',position:{x:2,z:2,floor:0}},{canOccupy:()=>true});
 const E=require(path+'fh-dnd-bestiary');
 s=P.start(s,'begin');
 const req={targetId:'subject',distance:5,now:100,consent:true};
 assert.throws(()=>S.borrowSenses(s,{...req,consent:false}),/DND_INVOCATION_GAZE/);
 assert.throws(()=>S.borrowSenses(s,{...req,distance:6}),/DND_INVOCATION_GAZE/);
 const n=S.borrowSenses(s,req);
 assert.equal(S.gazeSubject(n,100),'subject');assert.deepEqual(n.creatureTurns.actionsUsed,['player']);
 assert.throws(()=>S.borrowSenses(n,{...req,extend:true}),/DND_SPELL_UNAVAILABLE/);
 assert.equal(D.attackRollFlags(n.player,{...n.actors.subject,attackCannotSee:true}).disadvantage,true);
});
function hexer(invocation,level=4,gained=4){
 const b=input('warlock',level);if(invocation==='chains-of-carceri')b.progression.choices.pact='chain';b.progression.advancements[gained]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation}}};
 b.progression.choices.invocations=b.progression.choices.invocations.map(id=>id===invocation?'devils-sight':id);
 return M.create(b,T).character;
}
function warlockCast(s,spell,{id='enemy',random=()=>0,list=null,now=200,areaConfirmed=true}={}){
 return S.castSceneMagic(s,{id:'invoke-'+spell+'-'+s.revision,revision:s.revision,actorId:'player',targetId:id,spellId:spell,origin:'feat:eldritch-adept',
  distance:5,visible:true,targetConfirmed:true,components:{verbal:true,somatic:true,material:true},now,affected:list,areaConfirmed},{dm:true,random});
}
function withEnemy(p,species='ogre'){
 return P.place(D.initialState(p),{id:'enemy',species,relation:'hostile',position:{x:2,z:2,floor:0}},{canOccupy:()=>true});
}
test('Perdición exige espacio de Pacto y uso separado; concentración y descanso no confunden los dos',()=>{
 const C=require(path+'fh-dnd-capacities');const p=hexer('thief-of-five-fates'),s=withEnemy(p);
 const n=warlockCast(s,'bane');
 assert.equal(n.lastSpell.scene.slotSpent,'class:slot:2');
 assert.ok(n.actors.enemy.warlockEffects.bane);
 assert.equal(n.player.features.capacityUses['class:slot:2'],1);
 assert.equal(n.player.features.capacityUses['feat:eldritch-adept:bane'],1);
 let i=0;
 assert.equal(D.savingThrow(n.actors.enemy,'wis',10,{random:()=>i++===0?.55:.9}).bane,4);
 assert.equal(D.attackPenalty(n.actors.enemy,()=>2),2);
 n.player=C.recover(n.player,'short-rest');
 assert.throws(()=>warlockCast(n,'bane'),/DND_INVOCATION_PACT/);
 n.player=C.recover(n.player,'long-rest');
 assert.ok(warlockCast(n,'bane').actors.enemy.warlockEffects.bane);
 n.player.spellcasting.concentration=null;
 assert.equal(S.syncWarlockEffects(n,201),true);assert.ok(!n.actors.enemy.warlockEffects?.bane);
 assert.throws(()=>warlockCast(withEnemy(wizard('thief-of-five-fates')),'bane'),/DND_INVOCATION_PACT/);
});
test('Cadenas de Carceri rechaza tipos impropios, paraliza objetivos permitidos y marca un uso por criatura',()=>{
 const s=withEnemy(hexer('chains-of-carceri',16,16),'dretch');
 const fail=withEnemy(hexer('chains-of-carceri',16,16));
 assert.throws(()=>warlockCast(fail,'hold-monster'),/DND_INVOCATION_TARGET/);
 const n=warlockCast(s,'hold-monster');assert.ok(n.actors.enemy.conditions.includes('paralyzed'));
 assert.ok(D.attackRollFlags(n.player,n.actors.enemy).advantage);
 assert.equal(D.savingThrow(n.actors.enemy,'str',5,{random:()=>.99}).success,false);
 assert.throws(()=>warlockCast(n,'hold-monster'),/DND_INVOCATION_TARGET/);
 assert.ok(S.repeatWarlockSave(n,'enemy',()=>.99)[0].ended);assert.ok(!n.actors.enemy.conditions.includes('paralyzed'));
 assert.ok(warlockCast(s,'hold-monster',{random:()=>.99}).player.invocationTargets['chains-of-carceri'].includes('enemy'));
 const warded=JSON.parse(JSON.stringify(s));warded.actors.enemy.warlockEffects={'freedom-of-movement':{expires:260}};
 const resisted=warlockCast(warded,'hold-monster');
 assert.equal(resisted.lastSpell.scene.events[0].immune,true);
 assert.equal(resisted.actors.enemy.conditions.includes('paralyzed'),false);
});
test('Ralentizar valida el área, reduce velocidad/CA, impide reacciones y permite otra salvación al final',()=>{
 let s=withEnemy(hexer('mire-the-mind',8,8));
 assert.throws(()=>warlockCast(s,'slow',{areaConfirmed:false}),/DND_INVOCATION_AREA/);
 const n=warlockCast(s,'slow');assert.equal(D.movementSpeed(n.actors.enemy),20);assert.equal(D.armorClass(n.actors.enemy),9);
 const E=require(path+'fh-dnd-bestiary'),battle=P.start(n,'start');
 assert.equal(E.canReact(battle,'enemy'),false);
 assert.ok(S.repeatWarlockSave(n,'enemy',()=>.99)[0].ended);assert.equal(D.movementSpeed(n.actors.enemy),40);
});
test('Un elemental invocado ocupa un lugar, tiene PG, se vuelve hostil sin concentración y desaparece al vencer',()=>{
 const p=hexer('minions-of-chaos',12,12),s=withEnemy(p),position={x:5,z:2,floor:0};
 const n=S.castSceneMagic(s,{id:'elemental',revision:s.revision,actorId:'player',targetId:'player',distance:0,visible:true,
  spellId:'conjure-elemental',origin:'feat:eldritch-adept',point:position,pointDistance:25,elementConfirmed:true,elemental:'fire-elemental',canPlace:()=>true,
  now:200,targetConfirmed:true,components:{verbal:true,somatic:true,material:true}},{dm:true,random:()=>0});
 const id='summoned-elemental-1';assert.equal(n.actors[id].mapParticipant.relation,'ally');assert.ok(n.actors[id].hp>1);
 assert.deepEqual(n.actors[id].mapParticipant.position,position);
 n.player.spellcasting.concentration=null;S.syncWarlockEffects(n,205);
 assert.equal(n.actors[id].mapParticipant.relation,'hostile');
 S.syncWarlockEffects(n,260);assert.equal(n.actors[id].hp,0);
});
test('Polimorfar transforma una criatura real y devuelve el exceso a sus PG originales',()=>{
 const p=hexer('sculptor-of-flesh',8,8),s=withEnemy(p),old=s.actors.enemy.hp;
 let n=S.castSceneMagic(s,{id:'poly',revision:s.revision,actorId:'player',targetId:'enemy',distance:5,visible:true,willing:true,
  spellId:'polymorph',origin:'feat:eldritch-adept',beast:'wolf',bodyFits:true,now:200,targetConfirmed:true,components:{verbal:true,somatic:true,material:true}},
  {dm:true,random:()=>0});
 assert.equal(n.actors.enemy.bestiaryId,'wolf');assert.ok(n.actors.enemy.hp<old);
 const E=require(path+'fh-dnd-bestiary');n=E.adjust(n,'enemy',n.actors.enemy.hp+3);
 S.syncWarlockEffects(n,201);assert.equal(n.actors.enemy.bestiaryId,'ogre');assert.equal(n.actors.enemy.hp,old-3);
});
test('Polimorfar el propio PJ da un ataque de bestia, impide lanzar y restaura ficha y ataque al finalizar',()=>{
 const p=hexer('sculptor-of-flesh',8,8),s=withEnemy(p);
 const n=S.castSceneMagic(s,{id:'poly-pc',revision:s.revision,actorId:'player',targetId:'player',distance:0,visible:true,willing:true,
  spellId:'polymorph',origin:'feat:eldritch-adept',beast:'wolf',bodyFits:true,now:200,targetConfirmed:true,components:{verbal:true,somatic:true,material:true}},
  {dm:true,random:()=>0});
 assert.equal(n.player.bestiaryId,'wolf');assert.match(n.player.activeAttackId,/^beast-form/);assert.ok(D.validState(n));
 assert.throws(()=>warlockCast(n,'polymorph'),/DND_INVOCATION_PACT/);
 n.player.spellcasting.concentration=null;S.syncWarlockEffects(n,201);assert.equal(n.player.activeAttackId,p.activeAttackId);
});
test('Libro de secretos antiguos ofrece rituales de varias clases y copia con oro real',()=>{
 const b=input('warlock',4);b.progression.choices.pact='tome';b.progression.choices.tome=['druidcraft','light','mage-hand'];
 b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'book-of-ancient-secrets',rituals:['detect-magic','purify-food-and-drink']}}};
 const p=M.create(b,T).character,book=S.ritualBook(p);assert.equal(book.klass,'any');
 assert.deepEqual(book.known,['detect-magic','purify-food-and-drink']);p.inventory.coins.gp=100;
 const r=S.copyRitual(D.initialState(p),'augury',{written:true});assert.equal(r.cost,100);assert.equal(r.minutes,240);
 assert.ok(S.grants(r.state.player).some(x=>x.id==='augury'&&x.origin==='feat:eldritch-adept'&&x.ritualOnly));
});
test('Ralentizar posterga el efecto de una invocación incluso si gasta el último espacio',()=>{
 const E=require(path+'fh-dnd-bestiary'),s=P.start(withEnemy(hexer('thief-of-five-fates')),'start-bane',{rollInitiative:false});
 s.player.warlockEffects={slow:{owner:'enemy',expires:999,save:'wis',dc:99}};
 s.player.features.capacityUses={'class:slot:2':1};
 const pending=warlockCast(s,'bane',{random:()=>.5});
 assert.equal(pending.lastSpell.delayed.roll,11);
 assert.equal(pending.lastSpell.scene,undefined);
 assert.equal(pending.actors.enemy.warlockEffects?.bane,undefined);
 assert.equal(pending.player.features.capacityUses['class:slot:2'],2);
 const pass=state=>{
  const n=E.turn(state,{id:'end-'+state.revision,phase:'end',revision:state.revision});
  return E.turn(n,{id:'start-'+n.revision,phase:'start',revision:n.revision});
 };
 const finished=warlockCast(pass(pass(pending)),'bane',{random:()=>0});
 assert.ok(finished.actors.enemy.warlockEffects.bane);
 assert.equal(finished.player.features.capacityUses['class:slot:2'],2);
 assert.equal(finished.player.features.capacityUses['feat:eldritch-adept:bane'],1);
});
test('Abrazo de Hadar requiere brujo y Descarga sobrenatural, y mueve 10 ft como máximo una vez en su turno',()=>{
 const f=require(path+'fh-dnd-feats');
 assert.ok(!f.invocationOptions('wizard',8,{cantrips:['eldritch-blast']}).includes('grasp-of-hadar'));
 assert.ok(!f.invocationOptions('warlock',8,{cantrips:['mage-hand']}).includes('grasp-of-hadar'));
 const b=input('warlock',8);
 b.progression.choices.cantrips=['eldritch-blast',...b.progression.choices.cantrips.filter(x=>x!=='eldritch-blast')].slice(0,b.progression.choices.cantrips.length);
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'grasp-of-hadar'}}};
 const from={floor:0,x:1,z:2};
 const p=M.create(b,T).character,base=withEnemy(p);base.actors.enemy.mapParticipant.position.x=1+20*.3048;
 const state=P.start(base,'grasp-round');
 let i=0;const result=S.cast(state,{actorId:'player',id:'two-beams',revision:state.revision,spellId:'eldritch-blast',targets:['enemy'],
  targetConfirmed:true,components:{verbal:true,somatic:true}},{random:()=>[.99,0,.99,0][i++]??0});
 assert.equal(result.lastSpell.events.filter(e=>e.hadarGrasp).length,2);
 assert.equal(S.applyGrasp(result,0,from,()=>false),false);
 assert.equal(result.creatureTurns.graspUsed,undefined);
 const pos=result.actors.enemy.mapParticipant.position;
 assert.equal(S.applyGrasp(result,1,from,()=>true),true);
 assert.ok(Math.abs(P.distance(pos,result.actors.enemy.mapParticipant.position)-10)<1e-8);
 assert.equal(result.lastSpell.events[1].pulledFt,10);
 assert.equal(S.applyGrasp(result,0,from,()=>true),false);
});
test('Metamagia con Alta magia drow: Detectar dura 20 min y Levitar puede elegirse hasta 120 ft',()=>{
 const baseline=scene(),F=require(path+'fh-dnd-feats');
 baseline.player.features.feats.push(F.resolve({id:'metamagic-adept',choices:{metamagic:['extended','distant']}},
  {race:baseline.player.features.race,classId:baseline.player.classId,level:4,scores:baseline.player.abilities}));
 const n=cast(baseline,'detect-magic','extended',{metamagic:'extended'});
 assert.equal(n.player.spellcasting.concentration.expires,120);
 assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],1);
 assert.throws(()=>cast(n,'levitate','too-far',{distance:121,willing:true,weightLb:100,metamagic:'distant'}),/DND_SCENE_TARGET/);
 const raised=cast(n,'levitate','distant',{distance:120,willing:true,weightLb:100,metamagic:'distant'});
 assert.equal(raised.lastSpell.scene.lifted,true);
 assert.equal(raised.player.features.capacityUses['feat:metamagic-adept'],2);
 assert.equal(raised.player.features.capacityUses['feat:drow-high-magic:levitate'],1);
});
test('Lanza del letargo reduce 10 ft una vez y dura hasta cerrar el turno propio siguiente',()=>{
 const b=input('warlock',8);
 b.progression.choices.cantrips=['eldritch-blast',...b.progression.choices.cantrips.filter(x=>x!=='eldritch-blast')].slice(0,b.progression.choices.cantrips.length);
 b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'lance-of-lethargy'}}};
 const E=require(path+'fh-dnd-bestiary'),state=P.start(withEnemy(M.create(b,T).character),'start-lance');
 const n=S.cast(state,{id:'bolt',revision:state.revision,actorId:'player',spellId:'eldritch-blast',targets:['enemy'],targetConfirmed:true,
  components:{verbal:true,somatic:true}},{random:()=>.9});
 assert.equal(n.lastSpell.events.filter(e=>e.lethargyHit).length,2);
 assert.equal(S.applyLethargy(n,0,false),false);
 assert.equal(S.applyLethargy(n,1,true),true);
 assert.equal(D.movementSpeed(n.actors.enemy),30);
 assert.equal(S.applyLethargy(n,0,true),false);
 const end=(s,phase)=>E.turn(s,{id:phase+'-'+s.revision,phase,revision:s.revision});
 let next=n;
 for(const phase of ['end','start','end','start'])next=end(next,phase);
 assert.equal(D.movementSpeed(next.actors.enemy),30);
 next=end(next,'end');assert.equal(D.movementSpeed(next.actors.enemy),40);
});
test('Arma del Pacto mejorada amplía formas, competencia, tiradas y foco de brujo',()=>{
 const A=require(path+'fh-dnd-arms'),Sh=require(path+'fh-dnd-sheet'),F=require(path+'fh-dnd-feats');
 const build=improved=>{
  const b=input('warlock',8);
  b.shield=false;b.progression.choices.pact='blade';
  if(!b.progression.choices.spells.includes('hex'))b.progression.choices.spells[0]='hex';
  b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:improved?'improved-pact-weapon':'eldritch-mind'}}};
  return A.configure(withEnemy(M.create(b,T).character),{change:'stow',hand:0,planned:['','']});
 };
 const s=build(true),control=build(false);
 assert.ok(!F.invocationOptions('warlock',8,{pact:'chain'}).includes('improved-pact-weapon'));
 assert.ok(S.pactForms(s.player).includes('longbow'));
 assert.throws(()=>S.manifestPactWeapon(control,{form:'longbow',confirmed:true}),/DND_INVOCATION_BLADE/);
 const plain=S.manifestPactWeapon(control,{form:'longsword',confirmed:true}),extra=S.manifestPactWeapon(s,{form:'longsword',confirmed:true});
 assert.equal(Sh.attack(extra.player).attackBonus-Sh.attack(plain.player).attackBonus,1);
 assert.equal(Sh.attack(extra.player).damageBonus-Sh.attack(plain.player).damageBonus,1);
 const bow=S.manifestPactWeapon(extra,{form:'longbow',confirmed:true});
 assert.equal(bow.player.activeAttackId,A.conjuredPactId);assert.equal(Sh.attack(bow.player).ranged,true);
 assert.equal(bow.player.inventory.items.filter(i=>i.id===A.conjuredPactId).length,1);
 assert.equal(A.fireAllowed(bow.player,bow.player.attacks.find(w=>w.id===A.conjuredPactId)),false,'manifestar no otorga munición');
 const req={id:'hex',actorId:'player',origin:'class',spellId:'hex',now:100,curseAbility:'wis',targetId:'enemy',targetConfirmed:true,
  hexMethod:'class:slot:'+Object.keys(bow.player.spellcasting.slots)[0],distance:5,visible:true,components:{verbal:true,somatic:true,pactFocus:true}};
 const n=S.castSceneMagic(bow,{...req,revision:bow.revision},{dm:true});
 assert.equal(n.lastSpell.pactFocus,true);
 assert.throws(()=>S.castSceneMagic(plain,{...req,revision:plain.revision},{dm:true}),/DND_SPELL_FOCUS/);
});
test('Castigo sobrenatural pide impacto y espacio de Pacto, gasta uno por turno y derriba según tamaño',()=>{
 const A=require(path+'fh-dnd-arms'),E=require(path+'fh-dnd-bestiary');
 const b=input('warlock',8);b.shield=false;b.progression.choices.pact='blade';
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'eldritch-smite'}}};
 const setup=A.configure(withEnemy(M.create(b,T).character),{change:'stow',hand:0,planned:['','']});
 const s=P.start(S.manifestPactWeapon(setup,{form:'longsword',confirmed:true}),'smite-turn');
 const options={weaponId:A.conjuredPactId,hit:true,size:'large',choose:()=>true,chooseProne:()=>true,random:()=>0};
 assert.equal(D.eldritchSmite(s,'enemy',{...options,hit:false}),null);
 assert.equal(D.eldritchSmite(s,'enemy',{...options,choose:()=>false}),null);
 const n=D.eldritchSmite(s,'enemy',options);
 assert.equal(n.level,4);assert.equal(n.damage,5);assert.equal(n.prone,true);
 assert.equal(s.actors.enemy.conditions.includes('prone'),true);
 assert.equal(s.player.features.capacityUses['class:slot:4'],1);
 assert.equal(D.eldritchSmite(s,'enemy',options),null);
 let x=s;for(const phase of ['end','start'])x=E.turn(x,{id:phase+'-'+x.revision,phase,revision:x.revision});
 assert.equal(D.eldritchSmite(x,'enemy',{...options,size:'gargantuan',chooseProne:()=>assert.fail('no es elegible')}).prone,false);
});

test('Castigo sobrenatural en la reacción del mapa, con derribo voluntario y tramo de arrastre',()=>{
 const A=require(path+'fh-dnd-arms'),E=require(path+'fh-dnd-bestiary');
 const b=input('warlock',8);b.shield=false;b.progression.choices.pact='blade';
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'eldritch-smite'}}};
 const setup=A.configure(withEnemy(M.create(b,T).character),{change:'stow',hand:0,planned:['','']});
 let s=P.start(S.manifestPactWeapon(setup,{form:'longsword',confirmed:true}),'reaction-smite-turn');
 for(const phase of ['end','start'])s=E.turn(s,{id:phase+'-'+s.revision,phase,revision:s.revision});
 s.actors.enemy.mapParticipant.position={x:4*.3048,z:0,floor:0};
 const move={actorId:'enemy',movement:'walk',revision:s.revision,id:'move-smite',to:{x:9*.3048,z:0,floor:0}};
 const opts={origin:{x:0,z:0,floor:0},canSee:()=>true,canTraverse:()=>true,choose:()=>true,chooseSmite:()=>true};
 const rng=()=>{let i=0;return ()=>i++===0?.8:0;};
 const accept=E.moveCreature(s,move,{...opts,random:rng(),chooseSmiteProne:()=>true});
 const decline=E.moveCreature(s,move,{...opts,random:rng(),chooseSmiteProne:()=>false});
 const control=E.moveCreature(s,move,{...opts,random:rng(),chooseSmite:()=>false});
 assert.equal(accept.lastOpportunity.attack.smite.prone,true);
 assert.equal(decline.lastOpportunity.attack.smite.prone,false);
 assert.equal(control.lastOpportunity.attack.smite,undefined);
 assert.equal(accept.lastOpportunity.attack.damage,control.lastOpportunity.attack.damage+accept.lastOpportunity.attack.smite.damage);
 assert.equal(accept.player.features.capacityUses['class:slot:4'],1);
 assert.equal(decline.player.features.capacityUses['class:slot:4'],1);
 assert.equal(control.player.features.capacityUses?.['class:slot:4']??0,0);
 assert.ok(accept.creatureTurns.reactionsUsed.includes('player'));
 assert.ok(Math.abs(accept.creatureTurns.practiceMovedFt-9)<1e-7);
 assert.ok(Math.abs(decline.creatureTurns.practiceMovedFt-5)<1e-7);
});

test('Manto de sombras: brujo 15, Invisibilidad a nivel base sin espacios y con componentes normales',()=>{
 const F=require(path+'fh-dnd-feats');
 for(const [id,level] of [['wizard',15],['warlock',14]])
  assert.equal(F.invocationOptions(id,level,{}).includes('shroud-of-shadow'),false);
 const b=input('warlock',16);b.shield=false;
 b.progression.advancements[16]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'shroud-of-shadow'}}};
 const s=withEnemy(M.create(b,T).character);
 const req={id:'shroud',revision:s.revision,actorId:'player',spellId:'invisibility',origin:'feat:eldritch-adept',
  slotLevel:2,targets:['player'],targetConfirmed:true,now:200,components:{verbal:true,somatic:true,material:true}};
 assert.throws(()=>S.cast(s,{...req,slotLevel:5},{dm:true}),/DND_SPELL_SLOT/);
 assert.throws(()=>S.cast(s,{...req,components:{verbal:true,somatic:true}},{dm:true}),/DND_SPELL_COMPONENTS/);
 const n=S.cast(s,req,{dm:true});
 assert.equal(n.player.spellcasting.concentration.spellId,'invisibility');
 assert.equal(n.player.spellVeil.actionId,'shroud');
 assert.deepEqual(n.player.features.capacityUses,s.player.features.capacityUses);
 const again=S.cast(n,{...req,id:'shroud-2',revision:n.revision},{dm:true});
 assert.equal(again.player.spellVeil.actionId,'shroud-2');
 assert.deepEqual(again.player.features.capacityUses,s.player.features.capacityUses);
});

test('Escape del embaucador: uso propio por descanso largo, protección mágica y 5 ft para salir de agarre',()=>{
 const F=require(path+'fh-dnd-feats'),E=require(path+'fh-dnd-bestiary'),Move=require(path+'fh-dnd-movement-feats'),G=require(path+'fh-dnd-grapple'),C=require(path+'fh-dnd-capacities');
 const b=input('warlock',8);b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'tricksters-escape'}}};
 assert.equal(F.invocationOptions('warlock',6,{}).includes('tricksters-escape'),false);
 let s=P.start(withEnemy(M.create(b,T).character),'free-start');s=G.setGrapple(s,true);
 const req={id:'free',revision:s.revision,actorId:'player',targetId:'player',origin:'feat:eldritch-adept',
  spellId:'freedom-of-movement',targetConfirmed:true,now:100,distance:0,visible:true,components:{verbal:true,somatic:true,material:true}};
 assert.throws(()=>S.castSceneMagic(s,{...req,targetId:'enemy'},{dm:true}),/DND_SCENE_TARGET/);
 const n=S.castSceneMagic(s,req,{dm:true});
 assert.equal(n.player.spellcasting.concentration,null);
 assert.equal(n.player.features.capacityUses['feat:eldritch-adept:freedom-of-movement'],1);
 assert.equal(n.player.features.capacityUses['class:slot:4'],undefined);
 const migrated=require(path+'fh-dnd-save-adapter').migrate(n,s.player);
 assert.equal(D.freedomOfMovement(migrated.player),true);
 assert.equal(D.movementSpeed(n.player),0);
 assert.throws(()=>Move.escapeFreedom(n,'table',{nonmagical:false}),/DND_FREEDOM_ESCAPE/);
 const free=Move.escapeFreedom(n,'table',{nonmagical:true});
 assert.equal(D.movementSpeed(free.player),30);
 assert.equal(Move.budget(free).used,5);
 assert.equal(E.ownActionAvailable(free,'player'),false,'sólo el lanzamiento usó la acción');
 const move=Move.changeGround(free,{floor:0,x:1,z:1},true);
 assert.equal(Move.record(move,{floor:0,x:.95,z:1},{floor:0,x:1.1,z:1}),true);
 assert.equal(move.creatureTurns.tacticalMovement.roughFeet,0);
 move.player.warlockEffects.slow={expires:999};
 assert.equal(D.movementSpeed(move.player),30);
 assert.throws(()=>S.castSceneMagic(move,{...req,id:'free-2',revision:move.revision},{dm:true}),/DND_SPELL_SLOT/);
 assert.equal(S.syncWarlockEffects(move,160),true);
 assert.equal(D.movementSpeed(move.player),15);
 assert.equal(C.balances(C.recover(move.player,'short-rest')).find(e=>e.key==='feat:eldritch-adept:freedom-of-movement').remaining,0);
 assert.equal(C.balances(C.recover(move.player,'long-rest')).find(e=>e.key==='feat:eldritch-adept:freedom-of-movement').remaining,1);
});
test('Don de las profundidades: respira y nada siempre, presta respiración 24 h sin gastar espacio',()=>{
 const Move=require(path+'fh-dnd-movement-feats'),F=require(path+'fh-dnd-feats');
 const b=input('warlock',8);b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'gift-of-the-depths'}}};
 assert.equal(F.invocationOptions('wizard',8,{}).includes('gift-of-the-depths'),false);
 assert.equal(F.invocationOptions('warlock',4,{}).includes('gift-of-the-depths'),false);
 const s=withEnemy(M.create(b,T).character),req={id:'depths',revision:s.revision,actorId:'player',targetId:'enemy',
  origin:'feat:eldritch-adept',spellId:'water-breathing',targetConfirmed:true,now:100,
  components:{verbal:true,somatic:true,material:true}};
 const target={id:'enemy',distance:30,visible:true,willing:true};
 for(const bad of [{distance:31},{visible:false},{willing:false}])
  assert.throws(()=>S.castSceneMagic(s,{...req,affected:[{...target,...bad}]},{dm:true}),/DND_SCENE_TARGET/);
 assert.equal(D.breathesUnderwater(s.player),true);
 const n=S.castSceneMagic(s,{...req,affected:[target]},{dm:true});
 assert.equal(n.player.features.capacityUses['feat:eldritch-adept:water-breathing'],1);
 assert.equal(n.player.features.capacityUses['class:slot:4'],undefined);
 assert.equal(D.breathesUnderwater(n.actors.enemy),true);
 assert.equal(D.swimsAtWalkSpeed(n.actors.enemy),false);
 assert.equal(S.syncWarlockEffects(n,1539),false);
 assert.equal(S.syncWarlockEffects(n,1540),true);
 assert.equal(D.breathesUnderwater(n.actors.enemy),false);
 assert.equal(D.breathesUnderwater(n.player),true);
 const a={floor:0,x:.7,z:.5},to={floor:0,x:.7+.3048,z:.5};
 const battle=Move.changeGround(P.start(n,'depths-start'),a,true,'waterGround');
 const control=JSON.parse(JSON.stringify(battle));control.player.features.feats=[];
 Move.record(battle,a,to);Move.record(control,a,to);
 assert.equal(Math.round(Move.budget(battle).used),1);
 assert.equal(Math.round(Move.budget(control).used),2);
});

test('Tumba de Levistus: protege el daño inicial, duplica fuego posterior y termina en el turno propio',()=>{
 const E=require(path+'fh-dnd-bestiary'),C=require(path+'fh-dnd-capacities'),F=require(path+'fh-dnd-feats');
 const s=P.start(withEnemy(hexer('tomb-of-levistus',8,8)),'tomb-start');
 assert.equal(F.invocationOptions('wizard',8,{}).includes('tomb-of-levistus'),false);
 assert.equal(F.invocationOptions('warlock',4,{}).includes('tomb-of-levistus'),false);
 assert.equal(E.ownActionAvailable(s,'player'),true);
 s.player.temporaryHp=3;
 s.player.spellcasting.concentration={spellId:'hex',actionId:'hex-test',targets:['enemy']};
 const decline=E.adjust(s,'player',6,false,{type:'fire',chooseTomb:()=>false,random:()=>.99});
 assert.equal(decline.player.hp,s.player.hp-3);
 assert.equal(decline.player.features.capacityUses?.['invocation:tomb-of-levistus']??0,0);
 const n=E.adjust(s,'player',6,false,{type:'fire',chooseTomb:()=>true});
 assert.equal(n.player.hp,s.player.hp);
 assert.equal(n.player.temporaryHp,74);
 assert.equal(n.player.spellcasting.concentration,null);
 assert.deepEqual(n.creatureTurns.reactionsUsed,['player']);
 assert.equal(n.player.features.capacityUses['invocation:tomb-of-levistus'],1);
 assert.equal(D.movementSpeed(n.player),0);
 assert.equal(E.ownActionAvailable(n,'player'),false);
 let x=E.adjust(n,'player',5,false,{type:'fire',chooseTomb:()=>assert.fail('sin reacción o saldo')});
 assert.equal(x.player.temporaryHp,64);
 assert.equal(x.lastTraitEvent.damage,10);
 const turn=(z,phase)=>E.turn(z,{id:phase+'-tomb-'+z.revision,phase,revision:z.revision});
 for(const phase of ['end','start','end','start'])x=turn(x,phase);
 assert.equal(E.canReact(x,'player'),false);
 x=turn(x,'end');
 assert.equal(x.player.temporaryHp,0);assert.equal(x.player.tombOfLevistus,undefined);
 assert.equal(x.player.conditions.includes('incapacitated'),false);
 assert.equal(D.movementSpeed(x.player),30);
 assert.equal(C.recover(x.player,'short-rest').features.capacityUses['invocation:tomb-of-levistus'],0);
});
test('Manto de moscas: acción adicional, Intimidación, resto de CAR y daño al empezar turno',()=>{
 const E=require(path+'fh-dnd-bestiary'),Sh=require(path+'fh-dnd-sheet'),C=require(path+'fh-dnd-capacities');
 const p=hexer('cloak-of-flies',8,8);
 let s=P.start(withEnemy(p),'flies-start');s.player.abilities.cha=16;
 s.actors.enemy.mapParticipant.relation='ally';
 assert.equal(E.ownActionAvailable(s,'player'),true);
 const n=D.setCloakOfFlies(s,true),check=n.player;
 assert.ok(n.creatureTurns.bonusActionsUsed.includes('player'));
 assert.equal(E.ownActionAvailable(n,'player'),true);
 assert.throws(()=>D.setCloakOfFlies(n,false),/DND_CLOAK_FLIES/);
 assert.deepEqual(Sh.testFlags(check,'skill','intimidation'),{advantage:true,disadvantage:false});
 assert.deepEqual(Sh.testFlags(check,'skill','persuasion'),{advantage:false,disadvantage:true});
 assert.equal(Sh.testFlags(check,'save','cha').disadvantage,false);
 const turn=(z,phase,close)=>E.turn(z,{id:phase+'-flies-'+z.revision,phase,revision:z.revision},{fliesInRange:()=>close});
 const next=turn(n,'end'),outside=turn(next,'start',false),inside=turn(next,'start',true);
 assert.equal(outside.actors.enemy.hp,s.actors.enemy.hp);
 assert.equal(inside.actors.enemy.hp,s.actors.enemy.hp-3);
 const immune=JSON.parse(JSON.stringify(next));immune.actors.enemy.immunities=['poison'];
 assert.equal(turn(immune,'start',true).actors.enemy.hp,s.actors.enemy.hp);
 let ended=turn(turn(inside,'end'),'start');
 ended=D.setCloakOfFlies(ended,false);
 assert.equal(ended.player.cloakOfFlies,undefined);
 assert.equal(ended.player.features.capacityUses['invocation:cloak-of-flies'],1);
 assert.equal(C.recover(ended.player,'short-rest').features.capacityUses['invocation:cloak-of-flies'],0);
});

test('Don de los que viven eternamente: alcance 100 ft, Pacto de la Cadena y curación sólo propia',()=>{
 const feat=require(path+'fh-dnd-feats'),id='gift-of-the-ever-living-ones';
 assert.ok(feat.invocationOptions('warlock',4,{pact:'chain'}).includes(id));
 assert.ok(!feat.invocationOptions('warlock',4,{pact:'blade'}).includes(id));
 const b=input('warlock',8);
 b.progression.choices.pact='chain';
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:id}}};
 b.progression.advancements[4]={kind:'feat',feat:{id:'magic-initiate',choices:{magicClass:'cleric',cantrips:['sacred-flame','thaumaturgy'],spell:'cure-wounds'}}};
 const p=M.create(b,T).character;p.hp=1;
 const origin={x:0,z:0,floor:0},position={x:30.48,z:0,floor:0};
 let s=P.place(D.initialState(p),{id:'familiar',species:'owl',relation:'ally',position},{canOccupy:()=>true});
 assert.equal(S.livingGift(s,origin),false);
 s=S.bindFamiliar(s,{id:'familiar',confirmed:true});
 assert.equal(S.livingGift(s,origin),true);
 assert.equal(S.livingGift(s,{...origin,x:-.001}),false);
 assert.equal(S.livingGift(s,{...origin,floor:1}),false);
 assert.equal(D.spendHitDie(s.player,{random:()=>0,maximizeHealingDice:S.livingGift(s,origin)}).roll,8);
 assert.equal(D.spendHitDie(s.player,{random:()=>0,maximizeHealingDice:S.livingGift(s,{...origin,floor:1})}).roll,1);
 assert.throws(()=>S.hearFamiliar(s,{now:10,samePlane:true,confirm:true,receive:true}),/INVOCATION_FAMILIAR/);
 s=P.place(s,{id:'ally',species:'ogre',relation:'ally',position:{x:2,z:0,floor:0}},{canOccupy:()=>true});
 s.actors.ally.hp=11;
 const cast=(targetId,playerPosition)=>S.cast(s,{id:'heal',revision:s.revision,actorId:'player',origin:'feat:magic-initiate',spellId:'cure-wounds',innate:true,
  targets:[targetId],targetConfirmed:true,components:{verbal:true,somatic:true}},{playerPosition,random:()=>0});
 const wis=Math.floor((p.abilities.wis-10)/2);
 assert.equal(cast('player',origin).player.hp,1+8+wis);
 assert.equal(cast('player',{...origin,x:-1}).player.hp,1+1+wis);
 assert.equal(cast('ally',origin).actors.ally.hp,11+1+wis);
 const refreshed=M.create({...b,name:'Otra ficha del mismo personaje'},T).character;
 const reopened=require(path+'fh-dnd-save-adapter').migrate(s,refreshed);
 assert.equal(reopened.player.chainFamiliarId,'familiar');
 assert.equal(S.livingGift(reopened,origin),true);
 s.actors.familiar.hp=0;
 assert.equal(S.livingGift(s,origin),false);
});

for(const kind of ['maddening-hex','relentless-hex'])test(kind+' usa una maldición activa propia y sólo una acción adicional',()=>{
 const b=input('warlock',8);
 b.abilities.cha=16;b.method='custom';b.customNote='Prueba de invocaciones';
 b.progression.choices.invocations[b.progression.choices.invocations.length-1]='sign-of-ill-omen';
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:kind}}};
 const caster=M.create(b,T).character,origin={x:2,z:.476,floor:0},foe={x:2,z:2,floor:0},dst={x:2,z:3.524,floor:0};
 let s=withEnemy(caster);
 s=P.place(s,{id:'ally',species:'ogre',relation:'ally',position:{x:3.524,z:2,floor:0}},{canOccupy:()=>true});
 const opts={canSee:()=>true,canOccupy:()=>true,random:()=>0};
 const request={kind,id:'enemy',origin,now:200,selected:['ally'],destination:dst};
 assert.throws(()=>S.hexInvocation(s,request,opts),/DND_HEX_ANCHOR/);
 s=S.castSceneMagic(s,{id:'sign',revision:s.revision,actorId:'player',origin:'invocation:sign-of-ill-omen',spellId:'bestow-curse',targetId:'enemy',
   distance:5,visible:true,targetConfirmed:true,curseMode:'attacks',components:{verbal:true,somatic:true},now:200},{dm:true,random:()=>0});
 assert.equal(s.actors.enemy.warlockEffects['bestow-curse'].owner,'player');
 assert.equal(s.player.features.capacityUses['class:slot:4'],1);
 assert.equal(s.player.features.capacityUses['invocation:sign-of-ill-omen'],1);
 s=P.start(s,'hex-rondas',{rollInitiative:false});
 const noSight={...opts,canSee:()=>false};assert.throws(()=>S.hexInvocation(s,request,noSight),/DND_HEX_ANCHOR/);
 assert.throws(()=>S.hexInvocation(s,{...request,now:210},opts),/DND_HEX_ANCHOR/);
 if(kind==='maddening-hex'){
  assert.throws(()=>S.hexInvocation(s,{...request,origin:{...origin,z:-10}},opts),/DND_HEX_TARGET/);
  const n=S.hexInvocation(s,request,opts);
  for(const id of ['ally','enemy'])assert.equal(n.actors[id].hp,s.actors[id].hp-3);
  assert.throws(()=>S.hexInvocation(n,request,opts),/DND_HEX_ANCHOR/);
 }else{
  assert.throws(()=>S.hexInvocation(s,{...request,destination:foe},{...opts,canOccupy:()=>false}),/DND_HEX_DESTINATION/);
  assert.throws(()=>S.hexInvocation(s,{...request,destination:{...dst,z:8}},opts),/DND_HEX_DESTINATION/);
  const n=S.hexInvocation(s,request,opts);
  assert.deepEqual(n.lastHexInvocation.destination,dst);
  assert.deepEqual(n.actors.enemy.mapParticipant.position,foe);
  assert.ok(n.creatureTurns.bonusActionsUsed.includes('player'));
  assert.throws(()=>S.hexInvocation(n,request,opts),/DND_HEX_ANCHOR/);
 }
});

test('Maleficio 2014 habilita las invocaciones: tirada de ataque, rasgo, caída y traslado conservan espacio y duración',()=>{
 const b=input('warlock',8);
 const c=b.progression.choices;
 if(!c.spells.includes('hex'))c.spells[0]='hex';
 if(!c.cantrips.includes('eldritch-blast'))c.cantrips[0]='eldritch-blast';
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'maddening-hex'}}};
 const caster=M.create(b,T).character;
 const s=P.place(withEnemy(caster),{id:'near',species:'ogre',relation:'hostile',position:{floor:0,x:3.524,z:2}},{canOccupy:()=>true});
 const req={id:'native-hex',revision:s.revision,now:720,actorId:'player',distance:5,visible:true,curseAbility:'wis',
  spellId:'hex',origin:'class',hexMethod:'class:slot:4',targetId:'enemy',targetConfirmed:true,components:{verbal:true,somatic:true,material:true}};
 assert.throws(()=>S.castSceneMagic(s,{...req,distance:95},{dm:true}),/DND_SCENE_TARGET/);
 let n=S.castSceneMagic(s,req,{dm:true});
 const spell=n.player.spellcasting.concentration;
 assert.equal(spell.expires,1200,'a nivel 4 son 8 h, no 4 h de reglas nuevas');
 assert.ok(S.hexAnchor(n,'enemy',720));
 const Sh=require(path+'fh-dnd-sheet');
 assert.equal(Sh.testFlags(n.actors.enemy,'skill','perception',{}).disadvantage,true);
 assert.equal(Sh.testFlags(n.actors.enemy,'save','wis',{}).disadvantage,false);
 assert.equal(D.hexDamageFrom(n.actors.enemy,n.player,'player'),true);
 assert.equal(D.hexDamageFrom(n.actors.enemy,n.player,'near'),false);
 const pulse=S.hexInvocation(n,{kind:'maddening-hex',id:'enemy',origin:{x:2,z:.476,floor:0},selected:['near'],now:721},{canSee:()=>true});
 assert.equal(pulse.lastHexInvocation.events.length,2);
 const blast=S.cast(n,{id:'blast-hex',revision:n.revision,actorId:'player',origin:'class',spellId:'eldritch-blast',targets:['enemy'],
  targetConfirmed:true,components:{verbal:true,somatic:true}},{random:()=>.95});
 assert.ok(blast.lastSpell.events[0].damageBreakdown.some(p=>p.type==='necrotic'&&p.rolled===12));
 const rounds=P.start(n,'start-hex-test',{rollInitiative:false});
 assert.throws(()=>S.transferHex(rounds,{id:'near',now:722,distance:7,visible:true}),/DND_HEX_TRANSFER/);
 const target0=rounds.actors.enemy;target0.hp=0;
 S.syncWarlockEffects(rounds,722);
 assert.throws(()=>S.transferHex(rounds,{id:'near',now:722,distance:7,visible:true}),/DND_HEX_TRANSFER/);
 rounds.creatureTurns.round++;
 const moved=S.transferHex(rounds,{id:'near',now:723,distance:7,visible:true});
 assert.equal(moved.player.features.capacityUses['class:slot:4'],1);
 assert.equal(moved.player.spellcasting.concentration.expires,1200);
 assert.equal(moved.actors.near.warlockEffects.hex.ability,'wis');
 assert.equal(moved.actors.enemy.warlockEffects.hex,undefined);
 assert.ok(S.hexAnchor(moved,'near',723));
 S.syncWarlockEffects(moved,1200);
 assert.equal(moved.player.spellcasting.concentration,null);
 assert.equal(S.hexAnchor(moved,'near',1200),null);
});

test('Espada Maldita: acción adicional, bonificador, crítico con 19, curación y Maestro de maldiciones',()=>{
 const b=input('warlock',16,'hexblade'),id='maddening-hex';
 b.progression.subclassId='hexblade';b.abilities.cha=16;b.method='custom';b.customNote='Prueba de maldiciones';
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:id}}};
 if(!b.progression.choices.cantrips.includes('eldritch-blast'))b.progression.choices.cantrips[0]='eldritch-blast';
 const caster=M.create(b,T).character;caster.hp=10;
 const initial=P.place(withEnemy(caster),{id:'other',species:'ogre',relation:'hostile',position:{floor:0,x:3.524,z:2}},{canOccupy:()=>true});
 const origin={floor:0,x:2,z:.476},options={origin,canSee:()=>true};
 assert.throws(()=>S.startHexblade(initial,{id:'enemy',origin,now:0},{canSee:()=>false}),/DND_HEXBLADE/);
 let n=S.startHexblade(initial,{id:'enemy',origin,now:0},options);
 assert.equal(n.player.features.capacityUses['class:hexblade-curse'],1);
 assert.ok(S.hexAnchor(n,'enemy',.4));
 assert.equal(S.hexAnchor(n,'other',.4),null);
 assert.equal(n.player.spellcasting.concentration,null);
 assert.equal(D.attackCritical(n.actors.enemy,n.player,'player',19),true);
 assert.equal(D.attackCritical(n.actors.other,n.player,'player',19),false);
 assert.equal(D.hexbladeDamage(n.actors.enemy,n.player,'player'),5);
 const roll=[.91,0,.91,0,.91,0];
 const blast=S.cast(n,{id:'hexblade-crit',revision:n.revision,actorId:'player',origin:'class',spellId:'eldritch-blast',targets:['enemy'],targetConfirmed:true,
  components:{verbal:true,somatic:true}},{random:()=>roll.shift()??0});
 assert.equal(blast.lastSpell.events[0].roll,19);assert.equal(blast.lastSpell.events[0].critical,true);
 assert.equal(blast.lastSpell.events[0].damageBreakdown[0].rolled,19,'10 máximo + 1 extra + 5 competencia + 3 por Descarga agonizante');
 n.actors.enemy.hp=0;
 const heal=JSON.parse(JSON.stringify(n));assert.equal(S.syncHexblade(heal,.4,options),true);
 assert.equal(heal.player.hp,10+caster.level+Math.floor((caster.abilities.cha-10)/2));
 S.syncHexblade(n,.4,{...options,chooseTransfer:ids=>ids[0]});
 assert.equal(n.player.hp,10);
 assert.equal(n.actors.other.warlockEffects['hexblade-curse'].expires,1);
 assert.equal(n.player.features.capacityUses['class:hexblade-curse'],1);
 assert.ok(S.hexAnchor(n,'other',.4));
 S.syncHexblade(n,1,options);
 assert.equal(S.hexAnchor(n,'other',1),null);
});

test('Servidumbre inmortal: restos, control renovable, órdenes de mapa y fin sin eliminar criatura',()=>{
 const p=hexer('undying-servitude',8,8),capacity=require(path+'fh-dnd-capacities'),E=require(path+'fh-dnd-bestiary');
 const base=withEnemy(p,'goblin');base.actors.enemy.hp=0;
 const origin={floor:0,x:2,z:.476},opts={canPlace:()=>true,canReach:()=>true};
 const request={corpseId:'enemy',origin,now:60,confirmed:true,kind:'zombie'};
 assert.throws(()=>S.undeadSummon(base,{...request,confirmed:false},opts),/DND_UNDYING/);
 let n=S.undeadSummon(base,request,opts);
 const id=n.lastUndying.created,a=n.actors[id];
 assert.equal(n.actors.enemy,undefined);assert.equal(a.bestiaryId,'zombie');
 assert.equal(a.raisedUndead.expires,1501);assert.equal(a.mapParticipant.relation,'ally');
 assert.equal(n.player.features.capacityUses['invocation:undying-servitude'],1);
 assert.equal(n.player.features.capacityUses['class:slot:4']??0,0);
 assert.throws(()=>S.undeadSummon(n,{renew:[id],origin,now:80,confirmed:true},opts),/DND_UNDYING/);
 n.player=capacity.recover(n.player,'short-rest');
 assert.equal(capacity.balances(n.player).find(x=>x.key==='invocation:undying-servitude').remaining,0);
 n.player=capacity.recover(n.player,'long-rest');
 n=S.undeadSummon(n,{renew:[id],origin,now:1440,confirmed:true},opts);
 assert.equal(n.actors[id].raisedUndead.expires,2881);
 n=P.place(n,{id:'opponent',species:'ogre',relation:'hostile',position:{floor:0,x:3.524,z:2}},{canOccupy:()=>true});
 assert.throws(()=>S.undeadOrder(n,{ids:[id],origin:{...origin,z:-80},now:1441,kind:'attack',targetId:'opponent'}),/DND_UNDYING_ORDER/);
 const rounds=P.start(n,'undying-rounds',{rollInitiative:false});
 const ordered=S.undeadOrder(rounds,{ids:[id],origin,now:1441,kind:'attack',targetId:'opponent'});
 assert.ok(ordered.creatureTurns.bonusActionsUsed.includes('player'));
 assert.equal(ordered.actors[id].raisedUndead.order.targetId,'opponent');
 assert.throws(()=>S.undeadOrder(ordered,{ids:[id],origin,now:1441,kind:'defend'}),/DND_UNDYING_ORDER/);
 const oldHp=ordered.actors.opponent.hp;
 for(const scene of [rounds,ordered])scene.creatureTurns.at=scene.creatureTurns.order.indexOf(id);
 const strike=s=>E.strike(s,{id:'undead-hit',revision:s.revision,actorId:id,targetId:'opponent',actionId:'action-0',
  context:{distanceFt:5,melee:true}},{confirmed:true,random:()=>.9});
 assert.throws(()=>strike(rounds),/DND_UNDYING_ORDER/);assert.ok(strike(ordered).actors.opponent.hp<oldHp);
 S.syncWarlockEffects(n,2881);
 assert.equal(n.actors[id].raisedUndead.controlled,false);
 assert.equal(n.actors[id].mapParticipant.relation,'neutral');
 assert.ok(n.actors[id].hp>0);
});

test('Ataques bajo el agua: arma, nado, Libertad de movimiento y resistencia al fuego',()=>{
 const plain=hexer('tricksters-escape',8,8);
 plain.creatureEnvironment={underwater:true};
 const club={id:'club',ranged:false},dagger={id:'dagger',ranged:false},bow={id:'shortbow',ranged:true,rangeFt:80};
 const crossbow={id:'lightCrossbow',ranged:true,rangeFt:80};
 assert.equal(D.waterWeapon(plain,club,5).disadvantage,true);
 assert.equal(D.waterWeapon(plain,dagger,5).disadvantage,false);
 assert.equal(D.waterWeapon(plain,bow,50).disadvantage,true);
 assert.equal(D.waterWeapon(plain,crossbow,50).disadvantage,false);
 assert.equal(D.waterWeapon(plain,crossbow,85).autoMiss,true);
 const target={...withEnemy(plain).actors.enemy,attackDistance:85};
 assert.equal(D.attackHits({...crossbow,attackBonus:50},target,20,plain,'player'),false);
 const free=warlockCast(D.initialState(plain),'freedom-of-movement',{id:'player',list:[{id:'player',distance:0,visible:true}]}).player;
 assert.deepEqual(D.waterWeapon(free,bow,85),{disadvantage:false,autoMiss:false});
 assert.equal(D.attackHits({...crossbow,attackBonus:50},target,20,free,'player'),true);
 const swimmer=hexer('gift-of-the-depths',8,8);
 swimmer.creatureEnvironment={underwater:true};
 assert.equal(D.waterWeapon(swimmer,club,5).disadvantage,false);
 assert.equal(D.waterWeapon(swimmer,bow,50).disadvantage,true);
 assert.equal(D.mitigateDamage(free,7,'fire'),3,'el conjuro no elimina la resistencia del blanco sumergido');
 assert.equal(D.mitigateDamage(free,7,'cold'),7);
});

test('Tumba en exploración: peligro real, extinción por tiempo o siguiente turno al cambiar a Rondas',()=>{
 const X=require(path+'fh-dnd-expedition-feats'),s=withEnemy(hexer('tomb-of-levistus',8,8));
 const req={source:'trap',ability:'none',packets:[{type:'fire',amount:5}],now:300,confirmed:true,chooseTomb:()=>true};
 const n=X.hazard(s,req).state;
 assert.equal(n.player.temporaryHp,75);
 assert.equal(n.player.tombOfLevistus.endMinute,300.2);
 const before=X.hazard(n,{...req,now:300.1}).state;
 assert.equal(before.player.temporaryHp,65);
 assert.equal(D.expireTomb(before.player,300.12),false);
 const rounds=P.start(before,'ice-initiative',{rollInitiative:false});
 assert.equal(rounds.player.tombOfLevistus.endMinute,undefined);
 assert.equal(rounds.player.tombOfLevistus.endRound,1);
 assert.equal(D.expireTomb(before.player,300.2),true);
 assert.equal(before.player.temporaryHp,0);
 assert.equal(before.player.conditions.includes('incapacitated'),false);
});

test('La pila de huesos es un blanco de mapa de un solo uso y sólo crea un esqueleto',()=>{
 const s=D.initialState(hexer('undying-servitude',8,8)),origin={floor:0,x:2,z:.476},position={floor:0,x:2,z:2};
 const opts={canPlace:()=>true,canReach:()=>true};
 const n=S.registerUndeadBones(s,{id:'pile',origin,position,confirmed:true},opts);
 const req={bonesId:'pile',kind:'skeleton',origin,now:200,confirmed:true};
 assert.throws(()=>S.undeadSummon(n,{...req,kind:'zombie'},opts),/DND_UNDYING_CORPSE/);
 const raised=S.undeadSummon(n,req,opts);
 assert.equal(raised.undeadBones.length,0);
 assert.equal(raised.actors[raised.lastUndying.created].bestiaryId,'skeleton');
});

test('Mirada fantasmal dura un minuto, consume acción y concentración y queda limitada a 30 ft',()=>{
 const C=require(path+'fh-dnd-capacities'),origin={floor:0,x:2,z:0},p=hexer('ghostly-gaze',8,8);
 const initial=P.start(withEnemy(p),'ghost-rounds',{rollInitiative:false});
 initial.player.spellcasting.concentration={spellId:'invisibility',expires:300,targets:['player']};
 const n=S.startGhostGaze(initial,200);
 assert.equal(n.player.spellcasting.concentration.spellId,'ghostly-gaze');
 assert.equal(n.player.spellcasting.concentration.expires,201);
 assert.ok(n.creatureTurns.actionsUsed.includes('player'));
 assert.ok(S.ghostSight(n,'enemy',origin,200.9));
 assert.equal(S.ghostSight(n,'enemy',{...origin,z:-8},200.9),false);
 assert.equal(S.ghostSight(n,'enemy',{...origin,floor:1},200.9),false);
 n.actors.enemy.conditions.push('invisible');
 assert.equal(S.ghostSight(n,'enemy',origin,200.9),false);
 S.syncWarlockEffects(n,201);assert.equal(n.player.spellcasting.concentration,null);
 assert.equal(C.balances(C.recover(n.player,'short-rest')).find(x=>x.key==='invocation:ghostly-gaze').remaining,1);
});

test('Inversión de Cadena: ritual, 40 ft, acción adicional, impacto mágico, CD del brujo y resistencia por reacción',()=>{
 const b=input('warlock',8);b.method='custom';b.customNote='Prueba de familiar';b.abilities.cha=16;
 b.progression.choices.pact='chain';b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'investment-of-the-chain-master'}}};
 const p=M.create(b,T).character,E=require(path+'fh-dnd-bestiary');p.inventory.coins={cp:0,sp:0,ep:0,gp:20,pp:0};
 const origin={floor:0,x:2,z:.476},point={floor:0,x:3.524,z:2},id='new-familiar';
 const opts={canPlace:()=>true,canReach:()=>true};
 const validated=withEnemy(p,'gargoyle');
 const r={form:'imp',medium:'swim',ritual:true,id,origin,position:point,confirmed:true};
 assert.throws(()=>S.investFamiliar(validated,{...r,confirmed:false},opts),/DND_CHAIN_INVESTMENT/);
 let n=S.investFamiliar(validated,r,opts);
 assert.equal(n.player.inventory.coins.gp,10);
 assert.equal(n.lastInvestment.castingMinutes,70);
 assert.equal(n.player.features.capacityUses?.['class:slot:4']??0,0);
 assert.equal(n.player.chainFamiliarId,id);
 assert.equal(D.movementSpeed(n.actors[id]),20);
 n=S.familiarTravelMode(n,true);assert.equal(D.movementSpeed(n.actors[id]),40);
 n=P.start(n,'familiar-turns',{rollInitiative:false});
 const given=S.commandFamiliar(n);
 assert.ok(given.creatureTurns.bonusActionsUsed.includes('player'));
 for(const t of [n,given])t.creatureTurns.at=t.creatureTurns.order.indexOf(id);
 const strike=s=>E.strike(s,{id:'sting-test',revision:s.revision,actorId:id,targetId:'enemy',actionId:'action-0',
   context:{distanceFt:5,melee:true}},{confirmed:true,random:(()=>{const rolls=[.9,0,.2,0,0,0];return ()=>rolls.shift()??0;})()});
 assert.throws(()=>strike(n),/DND_CHAIN_INVESTMENT/);
 const fire=strike(given);
 assert.equal(fire.lastInvestmentSave.dc,p.spellcasting.dc);
 assert.equal(fire.lastEncounterAction.damageBreakdown[0].magical,true);
 assert.ok(fire.actors.enemy.hp<n.actors.enemy.hp);
 const f=fire.actors[id],damage=D.resolveTurnDamage(fire,id,[{type:'thunder',amount:9}],{chooseFamiliarResistance:()=>true});
 assert.equal(damage.damage,4);assert.ok(fire.creatureTurns.reactionsUsed.includes('player'));
 const repeated=D.resolveTurnDamage(fire,id,[{type:'thunder',amount:9}],{chooseFamiliarResistance:()=>true});
 assert.equal(repeated.damage,9);
 assert.ok(f.hp>0);
});

test('Una página del Tomo protege a un solo firmante y no impide muerte instantánea',()=>{
 const b=input('warlock',12),c=b.progression.choices,key='invocation:gift-of-the-protectors';
 c.pact='tome';c.tome=['guidance','light','message'];
 c.invocations=c.invocations.map(id=>['thirsting-blade','lifedrinker'].includes(id)?'devils-sight':id);
 b.progression.advancements[12]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'gift-of-the-protectors'}}};
 const C=require(path+'fh-dnd-capacities'),s=withEnemy(M.create(b,T).character);
 const n=S.editProtector(S.editProtector(s,{id:'player',touch:true,confirmed:true}),{id:'enemy',touch:true,confirmed:true});
 const hp=n.actors.enemy.hp;
 assert.equal(D.resolveTurnDamage(n,'enemy',[{type:'force',amount:hp*2}]).target.hp,0);
 assert.equal(C.balances(n.player).find(x=>x.key===key).remaining,1);
 const saved=D.resolveTurnDamage(n,'enemy',[{type:'force',amount:hp}]);
 assert.equal(saved.target.hp,1);assert.equal(saved.survival.id,'gift-of-the-protectors');
 assert.equal(D.resolveTurnDamage(n,'player',[{type:'force',amount:n.player.hp}]).target.hp,0);
 n.player=C.recover(n.player,'long-rest');
 const erased=S.editProtector(n,{id:'enemy',erase:true,confirmed:true});
 assert.equal(D.resolveTurnDamage(erased,'enemy',[{type:'force',amount:hp}]).target.hp,0);
 assert.equal(D.resolveTurnDamage(erased,'player',[{type:'force',amount:erased.player.hp}]).target.hp,1);
});

test('Talismán: recarga usos, salva sólo al portador y responde a impacto real con daño y empuje',()=>{
 const b=input('warlock',12),c=b.progression.choices;
 c.pact='talisman';
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'protection-of-the-talisman'}}};
 // Los descensos de prueba y salvación son parte de la misma joya; cada beneficio conserva su contador.
 const C=require(path+'fh-dnd-capacities'),p=M.create(b,T).character,n=withEnemy(p);
 assert.equal(D.talismanWearer(n),'player');
 const old={success:false,roll:3,bonus:1,dc:7};
 const save=D.talismanRoll(n,'player','save',old,{choose:()=>true,random:()=>.999});
 assert.equal(save.talisman,4);assert.equal(save.success,true);
 assert.equal(n.player.features.capacityUses['invocation:protection-of-the-talisman'],1);
 assert.equal(n.player.features.capacityUses['class:talisman-checks']??0,0);
 assert.equal(D.talismanRoll(n,'enemy','check',old,{choose:()=>true,random:()=>.999}),old);
 const moved=S.assignTalisman(n,'enemy',{touch:true,confirmed:true});
 assert.equal(D.talismanRoll(moved,'player','save',old,{choose:()=>true}),old);
 const after=D.talismanRoll(moved,'enemy','check',old,{choose:()=>true,random:()=>.999});
 assert.equal(after.talisman,4);assert.equal(after.success,true);
 const recovered=C.recover(moved.player,'long-rest');
 assert.equal(C.balances(recovered).find(x=>x.key==='class:talisman-checks').remaining,4);
 const r=input('warlock',8);r.progression.choices.pact='talisman';
 r.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'rebuke-of-the-talisman'}}};
 const m=P.start(withEnemy(M.create(r,T).character),'talisman-rounds',{rollInitiative:false});
 const r0={origin:{x:2,z:.476,floor:0},feet:10,now:60};
 m.lastEncounterAction={id:'hit-holder',actorId:'enemy',targetId:'player',hit:false};
 const opts={canSee:()=>true,canMove:()=>true};
 assert.equal(S.rebukeTalisman(m,r0,opts),m);
 m.lastEncounterAction.hit=true;
 assert.equal(S.rebukeTalisman(m,r0,{...opts,canSee:()=>false}),m);
 const q=S.rebukeTalisman(m,r0,opts);
 assert.equal(q.lastRebuke.damage,3);
 assert.equal(q.lastRebuke.pushed,10);
 assert.ok(q.creatureTurns.reactionsUsed.includes('player'));
 assert.equal(S.rebukeTalisman(q,r0,opts),q);
});

test('Vínculo del Talismán: el portador real y el brujo comparten usos para teleportarse a la casilla libre más próxima',()=>{
 const b=input('warlock',12),c=b.progression.choices;c.pact='talisman';
 b.progression.advancements[12]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'bond-of-the-talisman'}}};
 const C=require(path+'fh-dnd-capacities'),key='invocation:bond-of-the-talisman',p=M.create(b,T).character,raw=withEnemy(p);
 const origin={x:10,z:10,floor:0},options={origin,mover:'player',confirmed:true,canOccupy:()=>true};
 assert.throws(()=>S.bondTalisman(raw,options),/DND_TALISMAN_BOND/);
 const state=S.assignTalisman(raw,'enemy',{touch:true,confirmed:true});
 const dest=state.actors.enemy.mapParticipant.position;
 const n=S.bondTalisman(state,{...options,canOccupy:d=>Math.abs(d.x-dest.x)>1});
 assert.ok(Math.abs(Math.hypot(n.lastTalismanBond.to.x-dest.x,n.lastTalismanBond.to.z-dest.z)-1.524)<1e-8);
 assert.equal(C.balances(n.player).find(x=>x.key===key).remaining,3);
 const round=P.start(n,'bond-round',{rollInitiative:false});
 assert.throws(()=>S.bondTalisman(round,{...options,mover:'enemy'}),/DND_TALISMAN_BOND/);
 const reply=S.bondTalisman(n,{...options,mover:'enemy'});
 assert.deepEqual(reply.actors.enemy.mapParticipant.position,reply.lastTalismanBond.to);
 assert.equal(C.balances(reply.player).find(x=>x.key===key).remaining,2);
 assert.equal(C.balances(C.recover(reply.player,'short-rest')).find(x=>x.key===key).remaining,2);
 assert.equal(C.balances(C.recover(reply.player,'long-rest')).find(x=>x.key===key).remaining,4);
 assert.throws(()=>S.bondTalisman(n,{...options,origin:{...origin,floor:1}}),/DND_TALISMAN_BOND/);
 assert.throws(()=>S.bondTalisman(n,{...options,canOccupy:()=>false}),/DND_TALISMAN_BOND_DESTINATION/);
});

test('Escriba lejano: firmas separadas, palabra escrita sin espacio, respuesta voluntaria y borrado tras 1 min',()=>{
 const b=input('warlock',8),c=b.progression.choices;c.pact='tome';c.tome=['guidance','light','message'];
 c.invocations=c.invocations.map(id=>id==='thirsting-blade'?'devils-sight':id);
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'far-scribe'}}};
 const s=withEnemy(M.create(b,T).character),talk={id:'enemy',now:60,message:'Nos vemos pronto.',confirmed:true};
 assert.throws(()=>S.sendScribe(s,talk),/DND_SCRIBE_MESSAGE/);
 const n=S.editScribe(s,{id:'enemy',touch:true,confirmed:true});
 assert.throws(()=>S.sendScribe(n,{...talk,message:'uno '.repeat(26)}),/DND_SCRIBE_MESSAGE/);
 const out=S.sendScribe(n,talk),note=out.player.scribePage.messages[0];
 assert.equal(note.delivered,true);assert.deepEqual(out.player.features.capacityUses,n.player.features.capacityUses);
 const nope=S.sendScribe(n,{...talk,otherPlane:true},()=>0);
 assert.equal(nope.player.scribePage.messages[0].delivered,false);
 assert.throws(()=>S.replyScribe(nope,{sequence:note.sequence,reply:'No.',now:60,confirmed:true}),/DND_SCRIBE_REPLY/);
 const answered=S.replyScribe(out,{sequence:note.sequence,reply:'Aquí estoy.',now:60,confirmed:true});
 assert.equal(answered.player.scribePage.messages[0].reply,'Aquí estoy.');
 assert.equal(S.expireInvocations(answered,60.99),false);
 assert.equal(S.expireInvocations(answered,61),true);
 assert.equal(answered.player.scribePage.messages.length,0);
 const erased=S.editScribe(answered,{id:'enemy',erase:true,touch:true,confirmed:true});
 assert.equal(erased.player.scribePage.ids.length,0);
});

test('Aspecto de la Luna impide sólo sueño impuesto, no caída a 0 PG ni el veneno',()=>{
 const b=input('warlock',8),c=b.progression.choices;c.pact='tome';c.tome=['guidance','light','message'];
 c.invocations=c.invocations.map(id=>id==='thirsting-blade'?'devils-sight':id);
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'aspect-of-the-moon'}}};
 const s=withEnemy(M.create(b,T).character);
 assert.equal(D.forcedSleep(s.player,{now:20,duration:1}),false);
 assert.equal(D.applyChainVenom(s.player,{expires:21,dc:13,sleep:true,repeat:false}),true);
 assert.equal(s.player.conditions.includes('poisoned'),true);
 assert.equal(s.player.conditions.includes('unconscious'),false);
 assert.equal(D.resolveTurnDamage(s,'player',[{type:'force',amount:s.player.hp}]).target.hp,0);
 assert.equal(D.forcedSleep(s.actors.enemy,{now:20,duration:1}),true);
 assert.equal(s.actors.enemy.conditions.includes('unconscious'),true);
 S.expireInvocations(s,21);assert.equal(s.actors.enemy.conditions.includes('unconscious'),false);
});

test('Reabrir con ficha configurada conserva la Inversión, su orden y el gasto sin reinvocación',()=>{
 const Save=require(path+'fh-dnd-save-adapter');
 const b=input('warlock',8);b.progression.choices.pact='chain';
 b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'investment-of-the-chain-master'}}};
 const p=M.create(b,T).character;p.inventory.coins={cp:0,sp:0,ep:0,gp:20,pp:0};
 const id='familiar-guardado',s=S.investFamiliar(withEnemy(p),{form:'imp',medium:'swim',id,origin:{floor:0,x:1.524,z:0},
  position:{floor:0,x:0,z:0},confirmed:true},{canPlace:()=>true,canReach:()=>true});
 const round=S.commandFamiliar(P.start(S.familiarTravelMode(s,true),'familiar-save',{rollInitiative:false}));
 const map={__dndCharacter:{sheet:p}},packet=JSON.parse(JSON.stringify(Save.capture({dnd:round},map)));
 const restored=Save.restore(packet.world,packet.rules.data,map).dnd;
 S.syncWarlockEffects(restored,100);
 assert.equal(restored.player.chainFamiliarId,id);assert.equal(restored.player.inventory.coins.gp,10);
 assert.equal(D.investedFamiliar(restored,id),true);assert.equal(restored.actors[id].chainBond.attackOrder,true);
 assert.equal(D.movementSpeed(restored.actors[id]),40);
 assert.deepEqual(restored.creatureTurns.bonusActionsUsed,['player']);
 assert.throws(()=>S.commandFamiliar(restored),/DND_CHAIN_INVESTMENT/);
 const native=structuredClone(p);
 native.features.feats=native.features.feats.filter(f=>f.invocation!=='investment-of-the-chain-master');
 native.features.class.choices.invocations.push('investment-of-the-chain-master');
 const classRestored=Save.restore(packet.world,packet.rules.data,{__dndCharacter:{sheet:native}}).dnd;
 assert.equal(D.investedFamiliar(classRestored,id),true);
 const changed=structuredClone(native);changed.features.class.choices.invocations.pop();
 const removed=Save.restore(packet.world,packet.rules.data,{__dndCharacter:{sheet:changed}}).dnd;
 assert.equal(removed.player.chainFamiliarId,undefined);assert.equal(removed.actors[id].chainBond.invested,false);
 assert.equal(removed.actors[id].chainBond.attackOrder,undefined);
});

test('Reabrir reconstruye el arma del Pacto desde su forma, conservando manos, ataque, foco y coste',()=>{
 const A=require(path+'fh-dnd-arms'),Save=require(path+'fh-dnd-save-adapter');
 const b=input('warlock',8);b.shield=false;b.progression.choices.pact='blade';
 b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'improved-pact-weapon'}}};
 const p=M.create(b,T).character,id=A.conjuredPactId,map={__dndCharacter:{sheet:p}};
 const start=P.start(withEnemy(p),'blade-save',{rollInitiative:false});
 const n=S.manifestPactWeapon(start,{form:'longsword',confirmed:true});
 const original=structuredClone(n.player.attacks.find(a=>a.id===id));
 n.player.attacks.find(a=>a.id===id).damageDie=12;
 const save=JSON.parse(JSON.stringify(Save.capture({dnd:n},map)));
 const reopened=Save.restore(save.world,save.rules.data,map).dnd;
 assert.deepEqual(reopened.player.attacks.find(a=>a.id===id),original);
 assert.equal(reopened.player.activeAttackId,id);assert.equal(reopened.player.pactWeaponId,id);assert.ok(A.held(reopened.player).includes(id));
 assert.ok(S.pactFocus(reopened.player,{origin:'class'},{components:['S','M']}));
 assert.deepEqual(reopened.creatureTurns.actionsUsed,['player']);assert.equal(reopened.revision,n.revision);
 assert.equal(reopened.player.inventory.items.filter(r=>r.id===id).length,1);
 const bow=S.manifestPactWeapon(A.configure(withEnemy(p),{change:'stow',hand:0,planned:['','']}),{form:'longbow',confirmed:true});
 const bowSave=Save.capture({dnd:bow},map);
 const lost=structuredClone(p);lost.features.feats=lost.features.feats.filter(f=>f.invocation!=='improved-pact-weapon');
 const noBow=Save.restore(bowSave.world,bowSave.rules.data,{__dndCharacter:{sheet:lost}}).dnd;
 assert.equal(noBow.player.pactWeaponId,undefined);assert.ok(!noBow.player.inventory.items.some(r=>r.id===id));assert.ok(!A.held(noBow.player).includes(id));
 const different=structuredClone(p);different.features.class.choices.pact='chain';
 const noPact=Save.restore(save.world,save.rules.data,{__dndCharacter:{sheet:different}}).dnd;
 assert.equal(noPact.player.pactWeaponId,undefined);assert.ok(!noPact.player.inventory.items.some(r=>r.id===id));
});
