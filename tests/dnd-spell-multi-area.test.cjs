'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const base='../juego/rules/dnd/',M=require(base+'fh-dnd-spell-actions.js'),W=require(base+'fh-dnd-spell-spatial.js'),B=require(base+'fh-dnd-combat.js'),S=require(base+'fh-dnd-sheet.js'),K=require(base+'fh-dnd-bestiary.js'),D=require(base+'fh-dnd-content-2014.js'),P=require(base+'fh-dnd-spell-profile.js'),A=require(base+'fh-dnd-save-adapter.js');
const ids=['fire-storm','meteor-swarm'];
function setup(){const s=B.initialState(S.createCharacter({name:'Prueba',classId:'wizard',level:17,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:3,4:3,5:2,6:1,7:1,8:1,9:1},recovery:'long-rest',spells:ids.map(id=>({id,ability:'int',dc:17,attackBonus:9}))}}));for(const [id,x]of [['foe',5],['other',6],['far',16]]){s.actors[id]=K.instantiate('ogre');s.actors[id].hp=s.actors[id].maxHp=1000;s.actors[id].mapParticipant={version:1,instanceId:id,relation:'hostile',position:{x,z:0,floor:0}};}return s;}
function world(extra={}){return {point:p=>p?{x:p.x,y:p.floor*4+(p.y||0),z:p.z}:null,playerPosition:()=>({x:0,z:0,floor:0}),canSee:()=>true,canAffect:()=>true,...extra};}
function cast(s,id,extra={},options={}){return M.cast(s,{id:'cast-'+s.revision,revision:s.revision,actorId:'player',spellId:id,slotLevel:D.spells[id].level,targets:['player'],targetConfirmed:true,now:1,components:{verbal:true,somatic:true,material:true,costlyMaterial:true},...extra},{world:world(),random:()=>.5,...options});}
function rounds(s){s.creatureTurns={version:1,order:['player','foe'],at:0,round:1,active:true};return s;}
const fire='fire-storm',meteor='meteor-swarm',ft=.3048;
const p=(x,z=0,y=0)=>({floor:0,x,z,y}),cubes=[p(5),p(5+10*ft)],bursts=[p(5),p(7),p(9),p(11)];
const areaCast=(s,id,points,extra={},options={})=>cast(s,id,{spatial:{points},...extra},options);
test('Tormenta de fuego: cubos de 10 pies, unión de objetivos y gasto único',()=>{
 const s=setup(),n=areaCast(rounds(s),fire,cubes,{}, {random:()=>0});a.ok(M.automatic(fire));a.equal(n.actors.foe.hp,993);a.equal(n.actors.other.hp,993);a.equal(n.actors.far.hp,1000);a.equal(n.player.features.capacityUses['class:slot:7'],1);a.deepEqual(n.creatureTurns.actionsUsed,['player']);a.equal(n.lastSpell.area.shape,'union');a.equal(n.lastSpell.area.areas[0].size,10*ft);a.equal(s.actors.foe.hp,1000);
});
test('cubos encajan en la rejilla relativa; caras, altura y grupos independientes válidos',()=>{
 const s=setup(),w=world();const resolve=points=>W.resolve(s,{actorId:'player',spellId:fire,spatial:{points}},w);
 a.equal(resolve([p(5),p(8.1)]).area.areas.length,2);a.equal(resolve([p(5),p(5,0,10*ft)]).area.areas.length,2);
 a.equal(resolve([p(5),p(5+10*ft),p(20),p(20+10*ft)]).area.areas.length,4);
 for(const points of [[p(5),p(15)],[p(5),p(5+10*ft,10*ft)],[p(5),p(5+.1)],Array.from({length:11},(_,i)=>p(5+i*10*ft))])a.throws(()=>resolve(points),/DND_SPELL_SPATIAL/);
});
test('Enjambre requiere cuatro centros distintos; solaparse causa una salvación y un daño',()=>{
 const s=setup(),n=areaCast(s,meteor,bursts,{}, {random:()=>0});a.ok(M.automatic(meteor));a.equal(n.lastSpell.events.filter(e=>e.targetId==='foe').length,1);a.equal(n.actors.foe.hp,960);a.equal(n.lastSpell.area.areas.length,4);a.equal(n.player.features.capacityUses['class:slot:9'],1);
 for(const points of [bursts.slice(0,3),[...bursts,p(13)],[p(5),p(5),p(7),p(9)],[]])a.throws(()=>areaCast(s,meteor,points),/DND_SPELL_SPATIAL/);
});
test('dados compartidos, dos tipos de daño y defensas se aplican una sola vez por criatura',()=>{
 const s=setup();s.actors.foe.immunities.push('fire');s.actors.foe.resistances.push('bludgeoning');const n=areaCast(s,meteor,bursts,{}, {random:()=>0});a.equal(n.actors.foe.hp,990);a.equal(n.actors.other.hp,960);
 const saved=areaCast(setup(),meteor,bursts,{}, {random:()=>.999});a.ok(saved.lastSpell.events.find(e=>e.targetId==='foe').saved);a.equal(saved.actors.foe.hp,880);
 const p1=P.resolve(setup().player,fire),p2=P.resolve(setup().player,meteor);a.deepEqual(p1.damageTotal,{min:7,max:70});a.deepEqual(p2.damageTotal,{min:40,max:240});
});
test('no multiplica daño por cubo ni por nivel de espacio; borde compartido no repite impacto',()=>{
 const s=setup();s.actors.foe.mapParticipant.position.x=5+5*ft;
 for(const level of [7,8,9]){const n=areaCast(s,fire,cubes,{slotLevel:level},{random:()=>0});a.equal(n.actors.foe.hp,993);a.equal(n.lastSpell.events.filter(e=>e.targetId==='foe').length,1);}
});
test('todos los centros se validan antes de tirar y pagar: alcance, piso, visión y obstáculos',()=>{
 const s=setup(),before=JSON.stringify(s);let rolls=0;
 for(const [id,points,w]of [[fire,[p(5),p(60)],world()],[meteor,[...bursts.slice(0,3),p(1610)],world()],[meteor,[...bursts.slice(0,3),{...p(10),floor:1}],world({canAffect:(a,b)=>a.floor===b.floor})],[meteor,bursts,world({canSee:()=>false})],[fire,cubes,world({canAffect:()=>false})]]){
  a.throws(()=>areaCast(s,id,points,{}, {world:w,random:()=>{rolls++;return 0;}}),/DND_SPELL_SPATIAL/);a.equal(JSON.stringify(s),before);
 }a.equal(rolls,0);
});
test('plantas pueden excluirse y cobertura total mantiene al objetivo protegido',()=>{
 const s=setup();s.actors.foe.creatureType='plant';const n=areaCast(s,fire,cubes,{sparePlants:true},{random:()=>0});a.equal(n.actors.foe.hp,1000);a.equal(n.actors.other.hp,993);
 a.equal(areaCast(s,fire,cubes,{sparePlants:false},{random:()=>0}).actors.foe.hp,993);
 const covered=areaCast(setup(),fire,cubes,{}, {world:world({cover:(_,__,id)=>id==='foe'?'full':'none'}),random:()=>0});a.equal(covered.actors.foe.hp,1000);a.equal(covered.actors.other.hp,993);
});
test('Enjambre se extiende por una esquina abierta y no atraviesa una sala sellada',()=>{
 const s=setup();s.actors.foe.mapParticipant.position=p(6,2);s.actors.other.mapParticipant.position=p(6,-2);
 // Pared x=5, z<=0: la ruta abierta rodea el extremo z=0.
 const open=world({canAffect:(a,b)=>{if((a.x<5)===(b.x<5))return true;const z=a.z+(b.z-a.z)*(5-a.x)/(b.x-a.x);return z>.1;}});
 const request={actorId:'player',spellId:meteor,spatial:{points:[p(3,-2),p(2,-2),p(1,-2),p(0,-2)]}};
 const exposed=W.resolve(s,request,open);a.ok(exposed.targets.includes('other'));
 const closed=world({canAffect:(a,b)=>(a.x<5)===(b.x<5)});const protectedArea=W.resolve(s,request,closed);a.equal(protectedArea.targets.includes('other'),false);
});
test('Metamagia comparte el alcance y protege blancos del conjunto sin repetir el coste',()=>{
 const s=setup();s.player.features.feats=[{id:'metamagic-adept',metamagic:['distant','careful'],resource:{uses:2,recovery:'long-rest'}}];
 const distant=areaCast(s,fire,[p(60),p(60+10*ft)],{metamagic:'distant'},{random:()=>0});a.equal(distant.lastSpell.area.areas[0].size,10*ft);a.equal(distant.player.features.capacityUses['feat:metamagic-adept'],1);
 const careful=areaCast(s,fire,cubes,{metamagic:'careful',metamagicTargets:['foe']},{random:()=>0});a.equal(careful.actors.foe.hp,997);a.equal(careful.actors.other.hp,993);a.equal(careful.player.features.capacityUses['class:slot:7'],1);
});
test('guardado conserva la unión resuelta y el recurso gastado sin repetir impactos',()=>{
 const n=areaCast(setup(),meteor,bursts,{}, {random:()=>0}),loaded=A.migrate(JSON.parse(JSON.stringify(n)),setup().player);a.ok(B.validState(loaded));a.deepEqual(loaded.lastSpell.area,n.lastSpell.area);a.equal(loaded.player.features.capacityUses['class:slot:9'],1);a.equal(loaded.actors.foe.hp,960);
});
