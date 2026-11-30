'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const UI=require('../juego/rules/dnd/fh-dnd-target-feedback.js'),R=require('../juego/rules/dnd/fh-dnd-rules.js'),S=require('../juego/rules/dnd/fh-dnd-sheet.js'),C=require('../juego/rules/dnd/fh-dnd-combat.js');
const ctx={};vm.runInNewContext(fs.readFileSync('juego/rules/dnd/fh-dnd-target-strings.js','utf8'),ctx);const T=ctx.FH_DND_TARGET_TEXT;
test('variante de ataque: empate falla, superar impacta; pruebas y salvaciones conservan empate exitoso',()=>{
 assert.equal(R.d20Success({roll:15,modifier:0,dc:15,attack:true,strictArmorClass:true}),false);
 assert.equal(R.d20Success({roll:16,modifier:0,dc:15,attack:true,strictArmorClass:true}),true);
 assert.equal(R.d20Success({roll:15,modifier:0,dc:15}),true);
 assert.equal(R.d20Success({roll:20,modifier:-20,dc:100,attack:true,strictArmorClass:true}),true);
 assert.equal(R.d20Success({roll:1,modifier:100,dc:1,attack:true,strictArmorClass:true}),false);
 assert.equal(S.hitChance(0,15),25);
});
test('motor de daño respeta empate y conserva propiedad mágica sin mutar fichas',()=>{
 const p=S.createPilot();p.abilities.str=10;p.attacks[0].proficient=false;p.attacks[0].magical=true;
 const target=C.combatant({hp:40,armorClass:15}),state=C.initialState(p),before=JSON.stringify(target);
 const run=roll=>C.evaluate({rulesetId:'dnd',actionId:'hit',action:'attack',actor:{kind:'player',id:'a'},target:{kind:'creature',id:'b'},dice:{hit:roll,damage:[7],criticalDamage:[]}},{actor:p,target},state);
 assert.equal(run(15).hit,false);assert.equal(run(15).damage,0);assert.equal(run(16).damage,7);assert.equal(run(16).magical,true);assert.equal(JSON.stringify(target),before);
});
test('proyección de vida oculta cifras incluso en los datos públicos; vivos no aparecen 0%',()=>{
 assert.deepEqual(UI.health({hp:33,maxHp:40}),{percent:83});assert.deepEqual(UI.health({hp:1,maxHp:1000}),{percent:1});assert.deepEqual(UI.health({hp:0,maxHp:40}),{percent:0});
 assert.deepEqual(UI.health({hp:33,maxHp:40,known:true}),{percent:83,hp:33,maxHp:40});assert.equal(UI.health({hp:-1,maxHp:40}),null);
});
test('CA solo se deduce de observaciones; natural 1/20 no informan; límites adyacentes eliminan signo',()=>{
 let b=UI.observe(null,{roll:14,total:14,hit:false});assert.deepEqual(UI.clue(b),{value:13,sign:'>'});
 b=UI.observe(b,{roll:18,total:18,hit:true});assert.deepEqual(b,{lower:14,upper:17});
 b=UI.observe(b,{roll:15,total:15,hit:false});b=UI.observe(b,{roll:16,total:16,hit:true});assert.deepEqual(UI.clue(b),{value:15,sign:''});
 assert.deepEqual(UI.observe(b,{roll:20,total:100,hit:true}),b);assert.deepEqual(UI.observe(null,{roll:19,total:101,hit:false}),{lower:1,upper:100});
});
function dom(){const nodes=[];function el(tag){const n={tagName:tag,children:[],textContent:'',style:{},attrs:{},hidden:false,events:{},append(...v){this.children.push(...v);},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.events[k]=v;},remove(){this.removed=true;}};nodes.push(n);return n;}return {nodes,document:{body:el('body'),createElement:el}};}
test('fallo gris sin números; daño blanco, brillo mágico, expiración, ocultación y limpieza',()=>{
 const {nodes,document}=dom();let time=0,position={x:300,y:200};const ui=UI.create({document,text:T,readHead:()=>position,now:()=>time});
 ui.update({id:'enemy',health:UI.health({hp:33,maxHp:40})});const value=nodes.find(n=>n.className?.includes('dnd-target-hp-value'));assert.equal(value.textContent,'83 %');
 ui.present({targetId:'enemy',hit:false,total:15,roll:15,damage:0});const miss=nodes.find(n=>(n.className||'').includes('is-miss'));assert.equal(miss.textContent,'Fallo');assert.equal(Object.values(miss.attrs).join(' ').includes('15'),false);
 ui.present({targetId:'enemy',hit:true,total:16,roll:16,damage:7,damageType:'slashing',magical:true});const magic=nodes.find(n=>(n.className||'').includes('is-magical'));assert.equal(magic.textContent,'7');assert.equal(magic.style.color,'#fff');
 const before=magic.style.top;time=300;ui.tick();assert.notEqual(magic.style.top,before);position=null;ui.tick();assert.equal(magic.hidden,true);time=1200;ui.tick();assert.equal(magic.removed,true);assert.equal(miss.removed,true);ui.close();
});
test('motor envía daño/fallo al objetivo y no muestra el resultado del ataque encima del atacante',()=>{
 const Engine=require('../juego/rules/dnd/fh-dnd-engine.js');let result,own=0,view,project;
 globalThis.FH_DND_TARGET_TEXT=T;globalThis.FHDndTargetFeedback={health:UI.health,create:spec=>{project=spec.readHead;return {update:v=>view=v,present:r=>result=r,close(){}};}};
 globalThis.FH_DND_ROLL_TEXT={};globalThis.FHDndRollUI={create:()=>({show:()=>own++,tick(){},close(){}})};
 const session=Engine.create({document:{},identity:{characterId:'a',rulesetId:'dnd'},sessionId:'target',gameState:{dnd:C.initialState(S.createPilot())},readPlayer:()=>({}),readMinute:()=>0,readTargetHead:id=>({x:id==='dummy'?400:0,y:200}),save(){},notice(){throw Error('No toast expected');},random:()=>.5,targetPort:{read:id=>({id}),list:()=>[{id:'dummy'}],canAttack:()=>true,health:()=>({hp:1,maxHp:1}),receiveHit(){}}});
 try{session.attack('dummy');assert.equal(result.targetId,'dummy');assert.equal(own,0);assert.equal(project('dummy').x,400);session.tick();assert.deepEqual(view.health,{percent:100});}finally{session.close();delete globalThis.FHDndTargetFeedback;delete globalThis.FH_DND_TARGET_TEXT;delete globalThis.FHDndRollUI;delete globalThis.FH_DND_ROLL_TEXT;}
});
function animatedTarget(){
 const d=dom(),frames=new Map();let clock=0,id=0;
 d.document.defaultView={requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)};
 const ui=UI.create({document:d.document,text:T,readHead:()=>({x:200,y:180}),now:()=>clock});
 const node=cls=>d.nodes.find(n=>n.className?.split(' ').includes(cls));
 return {ui,node,frames,update:(percent,id='enemy')=>ui.update({id,health:{percent}}),step(t){clock=t;const callbacks=[...frames.values()];frames.clear();for(const f of callbacks)f();}};
}
test('objetivo comparte HUD del jugador y anima daño sin revelar HP ni necesitar actualizaciones',()=>{
 const h=animatedTarget();h.update(100);h.update(83);
 assert.ok(h.node('dnd-target-status').className.includes('dnd-combat-overhead'));
 assert.ok(h.node('dnd-target-ac').className.includes('dnd-oh-shield'));
 assert.equal(h.node('dnd-oh-red').style.width,'83%');assert.equal(h.node('dnd-oh-white').style.width,'100%');
 h.step(450);assert.equal(h.node('dnd-oh-white').style.width,'100%');
 h.step(825);assert.equal(h.node('dnd-oh-white').style.width,'91.5%');
 h.step(1200);assert.equal(h.node('dnd-oh-white').style.width,'83%');assert.equal(h.node('dnd-oh-white').hidden,true);
 assert.equal(h.node('dnd-target-hp-value').textContent,'83 %');assert.equal(h.frames.size,0);h.ui.close();
});
test('golpes consecutivos no reinician el rastro; curación usa verde; cambiar de objetivo limpia la animación',()=>{
 const h=animatedTarget();h.update(100);h.update(83);h.step(300);h.update(65);h.step(1200);
 assert.equal(h.node('dnd-oh-white').style.width,'65%');assert.equal(h.frames.size,0);
 h.update(90);h.step(1650);assert.equal(h.node('dnd-oh-green').style.width,'90%');assert.equal(h.node('dnd-oh-red').style.width,'65%');
 h.step(2400);assert.equal(h.node('dnd-oh-red').style.width,'90%');assert.equal(h.node('dnd-oh-green').hidden,true);
 h.update(40);h.update(100,'other');assert.equal(h.node('dnd-oh-white').hidden,true);assert.equal(h.node('dnd-oh-red').style.width,'100%');
 h.update(80,'other');assert.ok(h.frames.size>0);h.ui.update(null);assert.equal(h.frames.size,0);h.ui.close();
});
test('movimiento reducido fija las capas y cerrar cancela animación pendiente',()=>{
 const h=animatedTarget();h.update(100);h.update(80);assert.ok(h.frames.size>0);h.ui.close();assert.equal(h.frames.size,0);
 const {nodes,document}=dom();const ui=UI.create({document,text:T,readHead:()=>({x:0,y:0}),reduced:()=>true});
 ui.update({id:'enemy',health:{percent:100}});ui.update({id:'enemy',health:{percent:30}});
 const white=nodes.find(n=>n.className==='dnd-oh-white');assert.equal(white.style.width,'30%');assert.equal(white.hidden,true);ui.close();
});
