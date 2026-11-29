'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Engine=require('../juego/rules/dnd/fh-dnd-engine.js'),Combat=require('../juego/rules/dnd/fh-dnd-combat.js');
test('barra manual: empieza oculta, consulta fuera de combate y ocultación vence rondas/daño',()=>{
 const state={dnd:Combat.initialState()};
 const session=Engine.create({targetPort:{read:()=>null,list:()=>[],canAttack:()=>false,receiveHit(){}},gameState:state,
  identity:{characterId:'self',rulesetId:'dnd'},sessionId:'toggle',readPlayer:()=>({}),readMinute:()=>0,save(){},notice(){},document:null,time:{view:()=>({mode:'rounds'})}});
 assert.equal(session.getStatus().statsVisible,false);
 assert.equal(session.toggleStats(),true);assert.equal(session.getStatus().statsVisible,true);
 assert.equal(session.toggleStats(),false);state.dnd.player.hp--;session.tick();assert.equal(session.getStatus().statsVisible,false);
 session.toggleStats();session.close();assert.equal(session.getStatus().statsVisible,false);assert.equal(session.toggleStats(),false);
});
const source=fs.readFileSync('juego/assets/fh-context-engine-hook.js','utf8'),code=source.match(/const code=String.raw`([\s\S]*?)`;/)[1];
const tail=code.slice(code.indexOf(' const gesture=fhContextGesture;'),code.lastIndexOf('\n}'));
function route({kind='hold',object=false,hit=false,self=true}={}){
 const calls=[];
 const radial={syncContext:c=>calls.push(['sync',c?.key]),hide:()=>calls.push(['hide']),open:c=>calls.push(['open',c.key]),visible:false};
 const ownSession={getStatus:()=>({characterId:'self'})};
 const window={FHMoodFearUI:{targetAt:()=>self?{id:'self'}:null},FHLocationHUD:{peek:()=>calls.push(['location'])}};
 const THREE={Vector2:class{},Raycaster:class{setFromCamera(){}intersectObjects(){return hit?[{}]:[];}}};
 new Function('window','THREE','radial','ownSession','calls',
  `let fhContextGesture={kind:${JSON.stringify(kind)},source:'canvas',x:500,y:500};
   const key='object',title='Objeto',point={x:500,y:500},actions=${object?"[{run:()=>calls.push(['interact'])}]":"[]"};
   const fhTapRoots=${object?'[{}]':'[]'},innerWidth=1000,innerHeight=800,cam={},playerPose={occupied:false};
   const $=()=>({getBoundingClientRect:()=>({left:0,top:0,width:1000,height:800})});
   const ownStatsContext=()=>({key:'dnd-self:self'}),toggleDoor=()=>calls.push(['door']);
   ${tail}`)(window,THREE,radial,ownSession,calls);
 return calls;
}
test('hold propio abre menú; clic corto no lo abre ni alterna la barra',()=>{
 assert.ok(route().some(c=>c[0]==='open'&&c[1]==='dnd-self:self'));
 assert.ok(!route({kind:'tap'}).some(c=>c[0]==='open'));
 assert.ok(!route({self:false}).some(c=>c[0]==='open'));
});
test('objetos delante/al lado mantienen prioridad al pulsar y hacer clic',()=>{
 assert.ok(route({object:true,hit:true}).some(c=>c[0]==='open'&&c[1]==='object'));
 const clicked=route({kind:'tap',object:true,hit:true});assert.ok(clicked.some(c=>c[0]==='interact'));assert.ok(!clicked.some(c=>c[0]==='open'));
 assert.ok(route({object:true,hit:false}).some(c=>c[0]==='open'&&c[1]==='dnd-self:self'));
});
test('integración usa identidad propia y conserva el menú entre cuadros',()=>{
 const html=fs.readFileSync('index.html','utf8');assert.ok(html.includes("const fhHudOwnerId=DATA.__multimodeSave?.identity.rulesetId==='dnd'?DATA.__multimodeSave.identity.characterId:GameState.character?.id"));
 assert.ok(code.includes("radial.target==='dnd-self:'+ownSession.getStatus().characterId&&!fhContextGesture"));
 assert.ok(code.includes("run:()=>{ownSession.toggleStats();radial.hide();}"));
});
test('D&D sin supervivencia Legacy registra pies reales y abre su radial',()=>{
 const vm=require('node:vm');
 const window={};vm.runInNewContext(fs.readFileSync('juego/assets/fh-mood-fear-ui.js','utf8'),{window});
 const ui=window.FHMoodFearUI;
 // Reproducir la condición real: sin personaje/resources Legacy, nunca se llama bind().
 const fhSurvival=null;
 if(fhSurvival)ui.bind({},()=>({id:'self',bodyX:600,bodyY:400}));
 assert.equal(ui.targetAt({clientX:600,clientY:400}),null);
 const helper=code.slice(code.indexOf('function fhBindDndSelfTarget('),code.indexOf("window.FHSafeLock?.bind(fhContextCanvas"));
 const actualProject=ui.project;
 const THREE={Vector3:class{constructor(x,y,z){Object.assign(this,{x,y,z});}project(){return {x:this.x,y:this.y,z:0};}}};
 const session={getStatus:()=>({characterId:'self',closed:false})},renderer={domElement:{getBoundingClientRect:()=>({left:0,top:0,width:1000,height:800})}},cam={},hero={localToWorld:v=>{v.x=.2;v.y=0;return v;}};
 new Function('window','THREE','cam','renderer','hero','HERO_H',helper+';fhBindDndSelfTarget(window.session);')({...window,session},THREE,cam,renderer,hero,1.68);
 assert.equal(ui.targetAt({clientX:600,clientY:400}).id,'self');
 assert.equal(ui.targetAt({clientX:650,clientY:400}),null);
 assert.equal(ui.project,actualProject);
 assert.ok(code.includes('fhBindDndSelfTarget(ownSession);'));
});
