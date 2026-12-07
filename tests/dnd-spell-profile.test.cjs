'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const P=require('../juego/rules/dnd/fh-dnd-spell-profile.js'),D=require('../juego/rules/dnd/fh-dnd-content-2014.js'),M=require('../juego/rules/dnd/fh-dnd-spell-actions.js'),S=require('../juego/rules/dnd/fh-dnd-sheet.js'),B=require('../juego/rules/dnd/fh-dnd-combat.js'),K=require('../juego/rules/dnd/fh-dnd-bestiary.js'),W=require('../juego/rules/dnd/fh-dnd-spell-spatial.js');
const actor={level:5,abilities:{int:16},features:{feats:[]}};
function setup(){const s=B.initialState(S.createCharacter({name:'Mago',classId:'wizard',level:5,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:20,armorClass:12,hitDice:{sides:6,total:5,available:5},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:2},recovery:'long-rest',spells:['magic-missile','scorching-ray','acid-splash','longstrider','xge-tanido-por-los-muertos','xge-horno-de-aganazzar','xge-nube-de-bolas-de-nieve-de-sn-lloc'].map(id=>({id,ability:'int',dc:14,attackBonus:6}))}}));for(const [id,x]of [['a',3],['b',4]]){s.actors[id]=K.instantiate('ogre');s.actors[id].hp=s.actors[id].maxHp=100;s.actors[id].mapParticipant={version:1,relation:'hostile',position:{x,z:0,floor:0}};}return s;}
const world={point:p=>({x:p.x,y:p.floor*4+(p.y||0),z:p.z}),playerPosition:()=>({x:0,z:0,floor:0}),canSee:()=>true,canAffect:()=>true,cover:()=> 'none'};
const req=(s,id='magic-missile')=>({id:'cast',revision:s.revision,actorId:'player',spellId:id,slotLevel:D.spells[id].level,targets:['a','b'],targetConfirmed:true,now:1,components:{verbal:true,somatic:true,material:true},projectileAllocation:[{targetId:'a',count:2},{targetId:'b',count:1}]});
test('dados internos y límites visibles: 3d4, incremento 1d4 y total 4–16',()=>{
 const spell={id:'example',level:1,range:'60 feet',duration:'Instantaneous',damage:[{type:'fire',damage_at_slot_level:{1:'3d4',2:'4d4'}}]};
 a.deepEqual(P.resolve(actor,spell).damageTotal,{min:3,max:12});a.deepEqual(P.increase(actor,spell),{min:1,max:4});a.deepEqual(P.resolve(actor,spell,{slotLevel:2}).damageTotal,{min:4,max:16});
 a.deepEqual(P.parseDice('2d8 + 1d6 + MOD',-2),{terms:[{count:2,sides:8},{count:1,sides:6}],flat:-2,min:1,max:20});a.throws(()=>P.parseDice('4d6 OR 5d6'));a.throws(()=>P.parseDice('3d4garbage'));
});
test('todo el catálogo conserva tablas y umbrales de daño sin multiplicarlos por el nivel',()=>{
 for(const spell of Object.values(D.spells))for(let level=spell.level;level<=9;level++){
  if(spell.level===0&&level>0)break;
  const p=P.resolve(actor,spell,{slotLevel:level,ability:'int'});
  for(const [i,part]of p.damage.entries())if(part.known){const def=(spell.projectiles?.damage||spell.damage)[i],formula=def.dice_scaling?P.scaledFormula(def.dice_scaling,{slotLevel:def.scaleChoice&&def.type!==(spell.damage||[]).find(p=>p.scaleChoice)?.type?spell.level:level,baseLevel:spell.level,characterLevel:actor.level,modifier:3}):def.formula??P.threshold(def.damage_at_slot_level,level)??P.threshold(def.damage_at_character_level,actor.level);a.deepEqual({min:part.min,max:part.max},{min:P.parseDice(formula,3).min,max:P.parseDice(formula,3).max});}
 }
});
test('proyectiles por personaje y por espacio; Rayo de fuego conserva un solo impacto',()=>{
 for(const [level,count]of [[1,1],[4,1],[5,2],[11,3],[17,4]])a.equal(P.resolve({...actor,level},'eldritch-blast').projectiles.count,count);
 a.equal(P.resolve(actor,'scorching-ray',{slotLevel:4}).projectiles.count,5);a.deepEqual(P.resolve(actor,'magic-missile',{slotLevel:2}).damageTotal,{min:8,max:20});
 a.equal(P.resolve({...actor,level:17},'fire-bolt').projectiles.count,1);a.deepEqual(P.resolve({...actor,level:17},'fire-bolt').damageTotal,{min:4,max:40});
});
test('duración por umbrales, permanencia, concentración y Prolongado',()=>{
 for(const [level,minutes,concentration]of [[3,1,true],[4,10,true],[5,480,false],[6,480,false],[7,1440,false],[8,1440,false]]){const d=P.resolve(actor,'bestow-curse',{slotLevel:level}).duration;a.equal(d.minutes,minutes);a.equal(d.concentration,concentration);}
 a.equal(P.resolve(actor,'bestow-curse',{slotLevel:9}).duration.permanent,true);a.equal(P.resolve(actor,'geas',{slotLevel:8}).duration.minutes,525600);a.equal(P.resolve(actor,'geas',{slotLevel:9}).duration.permanent,true);
 a.equal(P.resolve(actor,'planar-binding',{slotLevel:9}).duration.minutes,527040);a.equal(P.resolve(actor,'magic-circle',{slotLevel:5}).duration.minutes,180);
 a.equal(P.resolve(actor,'longstrider',{metamagic:'extended'}).duration.minutes,120);a.equal(P.resolve(actor,'geas',{metamagic:'extended'}).duration.minutes,43200);
});
test('alcance, fuentes acumuladas, Toque y origen Self centralizados',()=>{
 const caster={...actor,features:{feats:[{id:'spell-sniper'}],class:{choices:{invocations:['eldritch-spear']}}}};a.equal(M.spellReach(caster,'eldritch-blast','distant'),1200);
 a.equal(P.resolve(caster,'cure-wounds',{metamagic:'distant'}).range.feet,30);
 a.equal(P.resolve(caster,'fire-bolt',{rangeModifiers:[{operation:'add',feet:30},{operation:'multiply',factor:2}]}).range.feet,600);
 a.equal(P.resolve(caster,'burning-hands',{metamagic:'distant',rangeModifiers:[{operation:'add',feet:99}]}).range.feet,0);
 const field=W.area(D.spells['burning-hands'],{x:4,z:3,floor:0},{x:10,z:3,floor:0},world);a.deepEqual(field.spec.origin,{x:4,y:0,z:3});
 a.equal(P.resolve(actor,'moonbeam').area.heightFt,40);
});
test('objetivos por incremento y restricciones espaciales compartidas',()=>{
 a.equal(P.resolve(actor,'invisibility',{slotLevel:4}).targeting.max,3);a.equal(P.resolve(actor,'longstrider',{slotLevel:3}).targeting.max,3);a.equal(P.resolve(actor,'mass-healing-word').targeting.max,6);a.equal(P.resolve(actor,'etherealness',{slotLevel:8}).targeting.max,3);a.equal(P.resolve(actor,'etherealness',{slotLevel:9}).targeting.max,6);
 const s=setup(),request={...req(s,'acid-splash'),slotLevel:0};a.deepEqual(W.resolve(s,request,world).targets,['a','b']);s.actors.b.mapParticipant.position.x=6;a.throws(()=>W.resolve(s,request,world));
 a.throws(()=>W.resolve(s,{...req(s,'hold-person'),slotLevel:3},world));
});
test('reparto 2+1, cuatro tiros a un objetivo y un único consumo; mismo cálculo en el mapa',()=>{
 const s=setup(),n=M.cast(s,req(s),{world,random:()=>0});a.deepEqual(n.lastSpell.events.map(e=>e.targetId),['a','a','b']);a.equal(n.actors.a.hp,96);a.equal(n.actors.b.hp,98);a.equal(n.player.features.capacityUses['class:slot:1'],1);a.equal(s.actors.a.hp,100);
 const single=M.cast(s,{...req(s),slotLevel:2,targets:['b'],projectileAllocation:[{targetId:'b',count:4}]},{world,random:()=>0});a.equal(single.actors.b.hp,92);a.equal(single.player.features.capacityUses['class:slot:2'],1);
});
test('repartos incompletos, excesivos o blancos ajenos rechazan antes de tirar y gastar',()=>{
 const s=setup(),before=JSON.stringify(s);let rolls=0;for(const groups of [[{targetId:'a',count:2}],[{targetId:'a',count:4}],[{targetId:'missing',count:3}],[{targetId:'a',count:1.5},{targetId:'b',count:1.5}]])a.throws(()=>M.cast(s,{...req(s),projectileAllocation:groups},{world,random:()=>{rolls++;return 0;}}));a.equal(rolls,0);a.equal(JSON.stringify(s),before);
});
test('cada rayo tiene su ataque; cobertura de un objetivo invalida toda la descarga',()=>{
 const s=setup();s.actors.a.armorClass=10;s.actors.b.armorClass=10;const values=[.6,0,0,0],n=M.cast(s,req(s,'scorching-ray'),{world,random:()=>values.shift()??0});a.equal(n.lastSpell.events.length,3);a.equal(n.lastSpell.events[0].hit,true);a.equal(n.lastSpell.events[1].hit,false);a.equal(n.lastSpell.events[2].hit,false);
 let calls=0;a.throws(()=>M.cast(s,req(s),{world:{...world,cover:(_from,_to,id)=>id==='b'?'full':'none'},random:()=>{calls++;return 0;}}));a.equal(calls,0);
});

test('curación con modificador negativo usa el mismo analizador que su rango visible',()=>{
 a.equal(M.dice('1d8 + MOD',-2,()=>0),0);a.equal(M.dice('1d8 + MOD',-2,()=>.999),6);a.equal(M.dice('2d8 + 1d6',0,()=>0),3);a.deepEqual(P.parseDice('1d8 + MOD',-2),{terms:[{count:1,sides:8}],flat:-2,min:0,max:6});
});

test('incrementos declarativos por espacio, personaje, dado mixto y curación',()=>{
 const example={id:'example',level:1,range:'60 feet',duration:'Instantaneous',damage:[{type:'fire',dice_scaling:{base:'3d4',perSlot:'1d4'}}],healing_scaling:{base:'1d8+MOD',perSlot:'1d8'}};
 const p=P.resolve(actor,example,{slotLevel:3,ability:'int'});
 a.deepEqual(p.damageTotal,{min:5,max:20});a.deepEqual(p.damage[0].terms,[{count:5,sides:4}]);
 a.equal(p.healing.min,6);a.equal(p.healing.max,27);a.equal(P.rollDice(p.healing,t=>t.count),6);
 const cantrip={...example,level:0,healing_scaling:null,damage:[{type:'fire',dice_scaling:{base:'1d6+1d4',characterLevels:[5,11,17],perCharacterStep:'1d6'}}]};
 a.deepEqual(P.resolve({...actor,level:11},cantrip).damageTotal,{min:4,max:22});
 a.deepEqual(P.resolve(actor,'circle-of-death',{slotLevel:9}).damageTotal,{min:14,max:84});
 a.deepEqual(P.resolve(actor,'arms-of-hadar',{slotLevel:3}).damageTotal,{min:4,max:24});
 a.equal(P.resolve(actor,'arms-of-hadar').area.sizeFt,10);
 a.equal(M.automatic('circle-of-death'),true);a.equal(M.automatic('arms-of-hadar'),true);
 a.equal(M.automatic('ray-of-sickness'),true);a.equal(M.automatic('witch-bolt'),true);
});

test('familia de trucos comparte umbrales y mantiene su cantidad de dados',()=>{
 for(const [id,sides]of [['vicious-mockery',4],['frostbite',6],['mind-sliver',6],['sword-burst',6],['primal-savagery',10]]){
  for(const [level,count]of [[1,1],[5,2],[11,3],[17,4]])a.deepEqual(P.resolve({...actor,level},id).damageTotal,{min:count,max:count*sides});
  a.equal(M.automatic(id),true);
 }
 a.equal(P.resolve(actor,'sword-burst').area.sizeFt,5);
 a.equal(P.resolve(actor,'primal-savagery').targeting.additionalRangeFt,5);
});

test('variantes de dado por estado del blanco comparten el perfil y muestran los límites reales',()=>{
 for(const [level,count]of [[1,1],[5,2],[11,3],[17,4]]){
  const p=P.resolve({...actor,level},'xge-tanido-por-los-muertos');
  a.deepEqual(p.damageTotal,{min:count,max:count*12});
  a.deepEqual(P.damageForTarget(p.damage[0],{hp:100,maxHp:100}).terms,[{count,sides:8}]);
  a.deepEqual(P.damageForTarget(p.damage[0],{hp:99,maxHp:100}).terms,[{count,sides:12}]);
 }
 const p=P.resolve(actor,'xge-tanido-por-los-muertos');
 a.equal(P.damageForTarget(p.damage[0],{hp:100,maxHp:100,temporaryHp:20}).max,16);
 a.equal(M.automatic('xge-tanido-por-los-muertos'),true);
});
test('Tañido por los muertos escoge el daño antes de resolverlo y la salvación exitosa lo evita',()=>{
 const id='xge-tanido-por-los-muertos',s=setup(),request={id:'toll',revision:s.revision,actorId:'player',spellId:id,slotLevel:0,targets:['a'],targetConfirmed:true,now:1,components:{verbal:true,somatic:true,material:true}};
 const values=[0,.999,.999],n=M.cast(s,request,{world,random:()=>values.shift()??0});
 a.equal(n.lastSpell.events[0].damage,16);
 s.actors.a.hp=99;
 const wounded=[0,.999,.999],w=M.cast(s,request,{world,random:()=>wounded.shift()??0});a.equal(w.lastSpell.events[0].damage,24);
 const saved=M.cast(s,request,{world,random:()=>.999});a.equal(saved.lastSpell.events[0].saved,true);a.equal(saved.lastSpell.events[0].damage,0);
});
test('línea y esfera de daño instantáneo comparten la geometría y el incremento',()=>{
 const line='xge-horno-de-aganazzar',sphere='xge-nube-de-bolas-de-nieve-de-sn-lloc';
 a.equal(M.automatic(line),true);a.equal(M.automatic(sphere),true);
 a.deepEqual(P.resolve(actor,line,{slotLevel:3}).damageTotal,{min:4,max:32});
 a.deepEqual(P.resolve(actor,sphere,{slotLevel:3}).damageTotal,{min:4,max:24});
 const s=setup(),from={x:0,z:0,floor:0},to={x:8,z:0,floor:0};
 const l=W.area(D.spells[line],from,to,world);
 a.equal(l.volume.contains({x:8,y:0,z:0}),true);
 a.equal(l.volume.contains({x:8,y:0,z:1}),false);
 a.equal(l.volume.contains({x:10,y:0,z:0}),false);
 const area=W.area(D.spells[sphere],from,{x:3,z:0,floor:0},world);
 a.equal(area.volume.contains({x:4,y:0,z:0}),true);
 a.equal(area.volume.contains({x:5,y:0,z:0}),false);
 const request={id:'snow',revision:s.revision,actorId:'player',spellId:sphere,slotLevel:2,spatial:{point:{x:3,z:0,floor:0}},targetConfirmed:true,now:1,components:{verbal:true,somatic:true,material:true}};
 const values=[.999,.999,.999,0,.999],n=M.cast(s,request,{world,random:()=>values.shift()??0});
 a.deepEqual(n.lastSpell.events.map(e=>e.damage),[18,9]);a.equal(n.player.features.capacityUses['class:slot:2'],1);
});

test('diez conjuros registrados comparten efectos, selección y dados',()=>{
 for(const id of ["thunderclap","xge-palabra-de-resplandor","hold-person","hold-monster","bane","bless","ray-of-sickness","blade-ward","blindness-deafness","lesser-restoration"])a.equal(M.automatic(id),true,id);
 a.deepEqual(P.resolve(actor,'thunderclap').damageTotal,{min:2,max:12});
 a.deepEqual(P.resolve(actor,'xge-palabra-de-resplandor').damageTotal,{min:2,max:12});
 a.equal(P.resolve(actor,'xge-palabra-de-resplandor').targeting.max,50);
 a.equal(P.resolve(actor,'hold-person',{slotLevel:4}).targeting.max,3);
 a.equal(P.resolve(actor,'hold-monster',{slotLevel:7}).targeting.max,3);
 a.equal(P.resolve(actor,'bless',{slotLevel:3}).targeting.max,5);
 a.equal(P.resolve(actor,'bane',{slotLevel:3}).targeting.max,5);
 a.deepEqual(P.resolve(actor,'ray-of-sickness',{slotLevel:3}).damageTotal,{min:4,max:32});
});
