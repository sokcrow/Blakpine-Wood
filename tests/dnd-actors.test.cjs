const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('../juego/rules/dnd/fh-dnd-actors.js'),D=require('../juego/rules/dnd/fh-dnd-content-2014.js');
// Los módulos del motor son ESM con extensión .js: se cargan desde el paquete, que es lo que corre en el juego.
const F=(()=>{const g=globalThis,had=g.document;g.document={createElement:()=>({getContext:()=>({})})};(0,eval)(fs.readFileSync(path.join(__dirname,'../juego/personajes/fh-personajes.js'),'utf8'));g.FHPersonajesFuente();g.document=had;return g.FHPersonajes;})();
const O=F.OPTIONS,CLASSES='barbarian bard cleric druid fighter monk paladin ranger rogue sorcerer warlock wizard artificer'.split(' '),SPECIES='human elf dwarf halfling gnome half-elf half-orc tiefling dragonborn tortle drow'.split(' '),ARMOR='none padded leather studded-leather hide chainShirt scaleMail breastplate halfPlate ringMail chainMail splint plate'.split(' ');
// Módulo moderno o futurista fuera de lugar en una mesa medieval.
const MODERN=/traje|esmoquin|frac|bomber|deportiva|cyber|abrigo|gabardina|chaqueta|capelina|tenis|plataforma|botin|cordones|oxford|trabajo|neon|sastre|tactico|punto|acolchado|sirvienta|princesa|gala$|coctel|verano|lolita|qipao|victoriano|exo|integral|astronauta|blaster|sable_luz|pistola|mosquete|gafete|auriculares|visor|mochila|implante|respirador|corbata|lentes/;
function check(s,who){
 const has=(v,list,what)=>assert.ok(v===undefined||list.includes(v),who+' '+what+': '+v);
 has(s.body.build,O.build,'complexión');has(s.body.ear,O.ear,'oreja');has(s.body.chin,O.chin,'barbilla');
 for(const k of ['eyes','brows','mouth','mark'])has(s.face[k],O[k],k);for(const k of ['back','fringe','sides','tied'])has(s.hair[k],O[k],k);
 for(const k of ['top','vest','waist','bottom','dress','outer','legwear','shoes']){has(s[k].type,O[k],k);assert.doesNotMatch(String(s[k].type),MODERN,who+' '+k);}
 has(s.outer.cape,O.cape,'capa');has(s.top.sleeve,O.sleeve,'manga');has(s.top.neck,O.neck,'cuello');has(s.weapon.type,O.weapon,'arma');if(s.weapon.shield)has(s.weapon.shieldType,O.shield,'escudo');
 for(const k of Object.keys(O.armor)){has(s.armor[k],O.armor[k],'armadura '+k);assert.doesNotMatch(String(s.armor[k]),MODERN,who+' '+k);}
 for(const a of s.accessories){has(a.type,O.accessory,'accesorio');assert.doesNotMatch(a.type,MODERN,who+' '+a.type);}
 for(const c of JSON.stringify(s).matchAll(/"#([^"]*)"/g))assert.match(c[1],/^[0-9a-f]{6}$/i,who+' color');
 assert.ok(s.tall>=.6&&s.tall<=4.8,who+' estatura '+s.tall);
 // vestido siempre: nadie sale sin ropa de la cintura para abajo
 assert.ok(s.dress.type!=='ninguno'||s.bottom.type!=='ninguno'||s.armor.hips!=='ninguno',who+' sin ropa');
}
test('cada quien sale siempre igual, y otro sorteo cambia',()=>{
 const p={seed:'Berta',name:'Berta',beingId:'commoner'};assert.deepEqual(F.roll(p),F.roll(p));assert.notDeepEqual(F.roll(p),F.roll({...p,again:1}));
 assert.notDeepEqual(F.roll({...p,name:'Hugo',seed:'Hugo'}).hair,F.roll(p).hair);
});
test('héroes creíbles: toda clase, especie y armadura usa piezas que existen y de época',()=>{
 for(const classId of CLASSES)for(const speciesId of SPECIES)for(const armorId of ARMOR)check(F.roll({seed:classId+speciesId+armorId,classId,speciesId,armorId,weaponId:'longsword',shield:true}),[classId,speciesId,armorId].join('/'));
});
test('la armadura y el arma son las que lleva',()=>{
 const s=F.roll({seed:'x',classId:'fighter',armorId:'plate',weaponId:'greataxe'});assert.equal(s.armor.chest,'placas');assert.equal(s.weapon.type,'hacha_doble');assert.ok(!s.weapon.shield);
 assert.equal(F.roll({seed:'x',classId:'rogue',armorId:'leather',weaponId:'shortsword'}).armor.chest,'cuero');
 const wild=F.roll({seed:'y',classId:'wizard',armorId:'none',weaponId:'quarterstaff'});assert.equal(wild.armor.chest,'ninguno');assert.equal(wild.weapon.type,'baston');
});
test('criaturas con cuerpo de persona: la lista del mapa y la del taller son la misma, y todas existen',()=>{
 for(const id of A.BODIES){assert.ok(D.monsters[id],id);for(let i=0;i<4;i++)check(F.roll({seed:id+i,beingId:id}),id);}assert.deepEqual([...A.BODIES].sort(),F.beings().sort());
 for(const id of ['wolf','adult-red-dragon','gelatinous-cube','giant-spider'])assert.equal(A.embodied(id),false,id);
});
test('un goblin es chico, un ogro grande y la abuela canosa',()=>{
 assert.ok(F.roll({seed:'g',beingId:'goblin'}).tall<1.25);assert.ok(F.roll({seed:'o',beingId:'ogre'}).tall>2.5);
 for(let i=0;i<6;i++)assert.match(F.roll({seed:'r'+i,name:'Abuela Rosa',beingId:'commoner'}).hair.color,/#(8f8a88|b9b4b0|d8d4d0)/);
});
test('qué animación toca',()=>{
 assert.equal(A.choose({speed:1}).clip,'Caminar');assert.equal(A.choose({speed:3}).clip,'Correr');assert.equal(A.choose({fight:true}).clip,'En guardia');assert.equal(A.choose({still:3,rest:'Pensativo'}).clip,'Pensativo');assert.equal(A.choose({still:3,rest:'Pensativo',armed:true}).clip,'Reposo');assert.equal(A.choose({dead:true,speed:3}).rate,0);
});
test('gestos a partir de lo que pasó',()=>{
 const base={attacks:[],actors:[{id:'player',hp:10},{id:'g',hp:7}],positions:{g:{x:1,z:2}}},g=A.gestures(base,{...base,attacks:[{seq:1,actorId:'player',to:{x:1,z:2},critical:true}],actors:[{id:'player',hp:4},{id:'g',hp:0}],lastSpell:{id:3,spellId:'fire-bolt',actorId:'player',events:[{targetId:'g'}]},encounter:{id:9,actorId:'g',hit:true,to:{x:0,z:0}}});
 assert.deepEqual(g.map(e=>e.id+':'+e.act),['player:Ataque especial','g:Ataque','player:Señalar','player:dolor']);assert.deepEqual(g[2].at,{x:1,z:2});assert.deepEqual(A.gestures(null,base),[]);
});

test('una ficha pegada sin arma toma la del héroe; si trae la suya, la conserva',()=>{
 const profile={seed:'Kael',name:'Kael',classId:'fighter',speciesId:'human',weaponId:'longsword',shield:true},look={skin:'#e8b893',body:{build:'fuerte'},hair:{fringe:'puntas'}};
 const w=F.armed(look,profile).weapon;assert.notEqual(w.type,'ninguna');assert.equal(w.shield,true);assert.equal(look.weapon,undefined);
 assert.equal(F.armed({...look,weapon:{type:'arco_corto'}},profile).weapon.type,'arco_corto');assert.equal(F.armed(undefined,profile),undefined);
});
test('la cara viva del motor llega con sus gestos y la pintada queda para quien no tiene 3D',()=>{
 const paint=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='getImageData'?()=>({data:new Uint8ClampedArray(64*64*4)}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>({addColorStop(){}}),set:(t,k,v)=>{t[k]=v;return true;}});
 const had=globalThis.Path2D;globalThis.Path2D=class{addPath(){}};const shop=F.create({makeCanvas:s=>({width:s,height:s,getContext:()=>paint})});
 const a=shop.actor('viva',{profile:{seed:'Bruna',name:'Bruna',classId:'fighter'},size:64,clips:[],live:true}),b=shop.actor('pintada',{profile:{seed:'Bruna',name:'Bruna',classId:'fighter'},size:64,clips:[]});globalThis.Path2D=had;
 assert.ok(a.mimic);assert.equal(b.mimic,null);for(const k of ['parpadeo','izquierda','derecha','dolor','enojo','sueno'])assert.equal(a.mimic.moves[k].length,a.mimic.rest.length,k);
 assert.ok(a.mimic.rest.every(Number.isFinite));assert.ok(a.mimic.moves.parpadeo.some(v=>v));assert.equal(new Set(F.buffers(a.mimic)).size,F.buffers(a.mimic).length);
});
test('al cambiar de animación, lo que acomoda el cuerpo (agacharse, IK) no se suma dos veces',()=>{
 const THREE=require('../juego/assets/vendor/three.min.js'),names=['Hips','WeaponL','WeaponR','Gear1','Gear2'],clip=name=>({name,n:2,dur:1,q:new Float32Array(Array.from({length:10},()=>[0,0,0,1]).flat()),p:new Float32Array([0,1,0,0,1,0]),move:{},strokes:[]});
 const b=A.body(THREE,{geometry:{position:new Float32Array(9),normal:new Float32Array(9),bones:new Uint8Array(12),weights:new Uint8Array(12),uv:new Uint8Array(6),color:new Uint8Array(12),ink:new Uint8Array(12),index:new Uint16Array([0,1,2])},bones:names.map((name,i)=>({name,parent:i?0:-1,at:[0,i?0:1,0]})),clips:[clip('Reposo'),clip('Caminar')],scale:1,height:1.8,canvas:{}});
 b.rig.pose=()=>{b.rig.hip[1]-=.4;};const y=()=>b.bones[0].position.y;b.play('Reposo');for(let i=0;i<30;i++)b.step(1/60);assert.ok(Math.abs(y()-.6)<1e-6);b.play('Caminar');for(let i=0;i<20;i++){b.step(1/60);assert.ok(Math.abs(y()-.6)<1e-5,'cuadro '+i+': '+y());}
});
test('el taller libera las pinturas y solo guarda las alas y los vértices de capa y falda con peso mayor a .45',()=>{
 const cuerpo={name:'Torso',P:[[0,1,0]],W:[{Hips:1}],F:[]};
 const capa={name:'Capa',P:[[0,1,1],[0,.8,1],[0,.6,1]],W:[{CapeL:.45,Hips:.55},{CapeL:.46,Hips:.54},{CapeL:.44,Hips:.56}],F:[]};
 const falda={name:'Falda',P:[[1,1,0],[1,.7,0]],W:[{SkirtR:.4,Hips:.6},{SkirtR:.8,Hips:.2}],F:[]};
 const ala={name:'Ala izquierda',P:[[0,1,0],[-1,1,0]],W:[{Hips:1},{WingL:1}],F:[]};
 const J={Hips:[0,1,0]},ch={parts:[cuerpo,capa,falda,ala],charts:{},atlas:{},spec:{},mode:0,joints:J,grip:{side:'R'},shape:{hip:1},scale:1,face:()=>({rest:{m:{}},pose(){}})},s=F.bony(ch);
 assert.deepEqual(s.parts,[
  {name:capa.name,P:[capa.P[1]],W:[capa.W[1]]},
  {name:falda.name,P:[falda.P[1]],W:[falda.W[1]]},
  {name:ala.name,P:ala.P,W:ala.W}
 ]);
 for(const k of ['charts','atlas','spec'])assert.equal(s[k],undefined,k);
 assert.equal(s.face,null);assert.equal(s.joints,J);assert.deepEqual([s.grip,s.shape,s.scale],[ch.grip,ch.shape,1]);assert.ok(s.boneList.length&&s.boneAt.Hips>=0);
 assert.deepEqual(F.bony({...ch,joints:{...J,Jaw:[0,1,0]}}).face(),{rest:{m:{}}});
});
