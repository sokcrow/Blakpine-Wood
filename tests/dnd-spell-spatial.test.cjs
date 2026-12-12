'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../juego/core/fh-spatial-area.js'),W=require('../juego/rules/dnd/fh-dnd-spell-spatial.js'),D=require('../juego/rules/dnd/fh-dnd-content-2014.js'),S=require('../juego/rules/dnd/fh-dnd-sheet.js'),B=require('../juego/rules/dnd/fh-dnd-combat.js'),M=require('../juego/rules/dnd/fh-dnd-spell-actions.js'),K=require('../juego/rules/dnd/fh-dnd-bestiary.js');
const origin={x:0,y:0,z:0},p=(x,z=0,y=0,floor=0)=>({x,z,y,floor}),world={point:a=>a?{x:a.x,y:a.floor*4+(a.y??0),z:a.z}:null,playerPosition:()=>p(0),canSee:()=>true,canAffect:(a,b)=>a.floor===b.floor,cover:()=> 'none'};
function state(){const s=B.initialState(S.createCharacter({name:'Mago',classId:'wizard',level:5,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:20,armorClass:12,hitDice:{sides:6,total:5,available:5},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:2},recovery:'long-rest',spells:['fireball','burning-hands','lightning-bolt','fire-bolt','thunderwave'].map(id=>({id,ability:'int',dc:14,attackBonus:6}))}}));
 for(const [id,pos]of [['near',p(3)],['far',p(20)],['ally',p(4)],['upstairs',p(3,0,0,1)]]){s.actors[id]=K.instantiate('ogre');s.actors[id].mapParticipant={version:1,position:pos,relation:id==='ally'?'ally':'hostile'};s.actors[id].hp=s.actors[id].maxHp=100;}return s;}
const request=(s,id,point)=>({id:'cast',revision:s.revision,actorId:'player',spellId:id,slotLevel:D.spells[id].level,targets:['far'],spatial:{point},components:{verbal:true,somatic:true,material:true}});
test('geometrías 3D: límites, orientación vertical y altura real',()=>{
 const sphere=G.create({shape:'sphere',origin,size:2});assert.ok(sphere.contains(p(0,0,2)));assert.ok(!sphere.contains(p(0,0,2.01)));
 const cone=G.create({shape:'cone',origin,size:10,direction:p(1)});assert.ok(cone.contains(p(10,5)));assert.ok(!cone.contains(p(10,5.01)));assert.ok(!cone.contains(p(-1)));
 const up=G.create({shape:'cone',origin,size:10,direction:p(0,0,1)});assert.ok(up.contains(p(0,0,8)));assert.ok(!up.contains(p(8)));
 const line=G.create({shape:'line',origin,size:10,width:2,height:4,direction:p(1)});assert.ok(line.contains(p(8,1,2)));assert.ok(!line.contains(p(8,1,2.01)));
 const cube=G.create({shape:'cube',origin,size:3,direction:p(1)});assert.ok(cube.contains(p(3,1.5,1.5)));assert.ok(!cube.contains(p(-.1)));
 const cylinder=G.create({shape:'cylinder',origin,size:2,height:8});assert.ok(cylinder.contains(p(0,0,8)));assert.ok(!cylinder.contains(p(0,0,-.1)));
 for(const volume of [sphere,cone,up,line,cube,cylinder])assert.ok(volume.edges().every(e=>e.length===2&&e.every(G.point)));
});
test('muro segmentado, radio y área configurable sin mutar datos',()=>{
 const wall=G.create({shape:'wall',width:1,height:4,segments:[[origin,p(5)],[p(5),p(5,5)]]});assert.ok(wall.contains(p(5,3)));assert.ok(!wall.contains(p(3,3)));
 const union=G.create({shape:'union',areas:[{shape:'sphere',origin,size:1},{shape:'radius',origin:p(5),size:1}]});assert.ok(union.contains(p(5)));assert.ok(!union.contains(p(3)));assert.throws(()=>G.create({shape:'sphere',origin,size:NaN}));
});
test('área calcula aliados, enemigos y lanzador; excluye otro piso y respeta obstáculos',()=>{
 const s=state(),req=request(s,'fireball',p(3));const plan=W.resolve(s,req,world,150);assert.deepEqual(plan.targets,['player','near','ally']);
 const obstructed={...world,canAffect:(a,b)=>a.floor===b.floor&&b.x!==4};assert.deepEqual(W.resolve(s,req,obstructed,150).targets,['player','near']);
 const self=W.resolve(s,request(s,'burning-hands',p(10)),world);assert.ok(!self.targets.includes('player'));assert.ok(self.targets.includes('near'));
});
test('lanzamiento espacial transaccional: ignora lista manual, comparte daño y permite área vacía',()=>{
 const s=state(),before=JSON.stringify(s);const n=M.cast(s,request(s,'fireball',p(3)),{world,random:()=>0});
 assert.equal(JSON.stringify(s),before);assert.deepEqual(n.lastSpell.events.map(e=>e.targetId),['player','near','ally']);assert.equal(n.actors.far.hp,100);assert.equal(n.actors.near.hp,n.actors.ally.hp);assert.ok(n.lastSpell.area);
 const empty=M.cast(s,request(s,'fireball',p(30)),{world,random:()=>0});assert.deepEqual(empty.lastSpell.events,[]);assert.equal(empty.player.features.capacityUses['class:slot:3'],1);
});
test('alcance, pisos, cobertura y punto inválido rechazan sin consumir ni tirar dados',()=>{
 const s=state(),before=JSON.stringify(s);let rolls=0;
 for(const point of [p(1000),p(3,0,0,1),{x:3,z:0,floor:0,y:NaN}])assert.throws(()=>M.cast(s,request(s,'fireball',point),{world,random:()=>{rolls++;return 0;}}));
 assert.throws(()=>M.cast(s,{...request(s,'fire-bolt'),targets:['far']},{world:{...world,cover:()=> 'full'}}));assert.equal(rolls,0);assert.equal(JSON.stringify(s),before);
});
test('validación espacial conserva la desventaja por hostil adyacente',()=>{
 const s=state();s.actors.near.armorClass=10;let calls=0;
 const req={...request(s,'fire-bolt'),targets:['near'],mapAttack:{id:'near',distance:0,cover:'none',adjacentHostile:true}};
 const n=M.cast(s,req,{world,random:()=>{calls++;return calls===1?.999:0;}});
 assert.equal(n.lastSpell.events[0].hit,false);assert.equal(calls,2);assert.equal(n.actors.near.hp,100);
});
test('alcances con espacios del catálogo suplementario mantienen sus dimensiones',()=>{
 assert.equal(M.spellReach(state().player,'create-bonfire'),60);
});
test('Cuidadoso puede proteger al lanzador dentro de un área calculada por el mapa',()=>{
 const s=state();s.player.features.feats=[{id:'metamagic-adept',metamagic:['careful','subtle'],resource:{uses:2,recovery:'long-rest'}}];
 const n=M.cast(s,{...request(s,'fireball',p(3)),metamagic:'careful',metamagicTargets:['player']},{world,random:()=>0});
 assert.equal(n.lastSpell.events.find(e=>e.targetId==='player').saved,true);assert.equal(n.actors.near.hp,92);
});
