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
 b.progression.choices.invocations=['eldritch-spear','repelling-blast','armor-of-shadows'];b.abilities={str:8,dex:14,con:13,int:12,wis:10,cha:15};b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'agonizing-blast'}}};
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
