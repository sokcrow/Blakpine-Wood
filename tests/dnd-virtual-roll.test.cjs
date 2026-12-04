'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const rules=require('../juego/rules/dnd/fh-dnd-rules.js'),sheet=require('../juego/rules/dnd/fh-dnd-sheet.js'),UI=require('../juego/rules/dnd/fh-dnd-roll-ui.js');
const texts={};vm.runInNewContext(fs.readFileSync('juego/rules/dnd/fh-dnd-roll-strings.js','utf8'),texts);const T=texts.FH_DND_ROLL_TEXT;
test('porcentaje exacto, ventaja/desventaja, 1/20 y colores 0/50/100',()=>{
 assert.equal(rules.d20Chance({modifier:3,dc:15}),45);
 assert.equal(rules.d20Chance({modifier:3,dc:15,advantage:true}),69.75);
 assert.equal(rules.d20Chance({modifier:3,dc:15,disadvantage:true}),20.25);
 assert.equal(rules.d20Chance({modifier:3,dc:15,advantage:true,disadvantage:true}),45);
 assert.equal(rules.d20Chance({modifier:20,dc:1}),100);assert.equal(rules.d20Chance({modifier:-10,dc:100}),0);
 assert.equal(rules.d20Chance({modifier:20,dc:1,attack:true}),95);assert.equal(rules.d20Chance({modifier:-10,dc:100,attack:true}),5);
 assert.deepEqual([0,50,100].map(UI.hue),[0,60,120]);
});
test('porcentajes coinciden con pruebas reales en todos los dados y CD 1–30',()=>{
 const p=sheet.createPilot();for(let dc=1;dc<=30;dc++){
  let success=0;for(let roll=1;roll<=20;roll++)success+=sheet.testD20(p,'skill','perception',{dc,random:()=>(roll-.5)/20}).success?1:0;
  assert.equal(rules.d20Chance({modifier:sheet.bonus(p,'skill','perception'),dc}),success*5);
 }
});
test('CD desconocida no se lee ni permite revelar probabilidad',()=>{
 const spec={modifier:3,knownDifficulty:false,get dc(){throw Error('reveló CA');}};
 assert.deepEqual(UI.preview(spec),{modifier:3,dc:null,chance:null});
 assert.throws(()=>UI.preview({modifier:3,knownDifficulty:true,dc:0}));
});
function dom(){
 const listeners={};class Node{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.attrs={};this.events={};this.textContent='';this.hidden=false;}append(...n){this.children.push(...n);}setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,fn){this.events[k]=fn;}remove(){this.removed=true;}focus(){document.activeElement=this;}click(){this.events.click?.();}}
 const document={body:new Node('body'),activeElement:null,createElement:t=>new Node(t),addEventListener:(k,fn)=>listeners[k]=fn,removeEventListener:k=>delete listeners[k]};return {document,listeners};
}
const nodes=n=>[n,...n.children.flatMap(nodes)];
// Isolate dialog lifecycle here. Real contacts and the complete rules path are tested below.
const fakePhysics={launch:({count})=>{let elapsed=0;return {step:seconds=>{elapsed+=seconds;return {phase:elapsed>=1?'settled':'rolling',elapsed,dice:elapsed>=1?Array(count).fill(12):null,radius:.8,bodies:Array.from({length:count},()=>({position:[0,.64,0],quaternion:[0,0,0,1]}))};}};}};
const createUI=options=>UI.create({physics:fakePhysics,...options});

test('dado manual: no ejecuta antes de pulsar, cancelar no consume, bloqueo y cierre',()=>{
 const {document,listeners}=dom();let used=0,clock=0;const ui=createUI({document,text:T,readHead:()=>({x:20,y:100}),now:()=>clock});
 const execute=()=>{used++;return {roll:12,modifier:3,total:15,success:true};};
 const spec={label:'Percepción',modifier:3,dc:15,knownDifficulty:true};
 assert.ok(ui.request(spec,execute));assert.equal(used,0);assert.ok(UI.isOpen());assert.equal(ui.request(spec,execute),false);
 nodes(document.body).find(n=>n.textContent==='Cancelar').click();assert.equal(used,0);assert.equal(UI.isOpen(),false);
 ui.request(spec,execute);const roll=nodes(document.body).filter(n=>n.attrs['aria-label']==='Tirar D20').at(-1);roll.click();roll.click();assert.equal(used,0);clock=1000;ui.tick();assert.equal(used,1);clock=2200;ui.tick();assert.equal(UI.isOpen(),false);
 const result=nodes(document.body).find(n=>n.className==='dnd-roll-result is-success');assert.equal(result.hidden,false);
 assert.ok(nodes(result).some(n=>n.textContent==='✓ ÉXITO'));assert.equal(result.children.length,2);assert.ok(!nodes(result).some(n=>n.className==='dnd-roll-detail'||n.textContent.includes('=')));clock=6200;ui.tick();assert.ok(result.hidden);
 ui.request(spec,execute);listeners.keydown({key:'Escape',stopPropagation(){},preventDefault(){}});assert.equal(used,1);
 ui.close();assert.ok(result.removed);assert.equal(UI.isOpen(),false);
});
test('resultado de fallo, privacidad del diálogo y retirada sin cabeza visible',()=>{
 const {document}=dom();let clock=0;const ui=createUI({document,text:T,readHead:()=>null,now:()=>clock});
 ui.request({label:'Ataque',modifier:5,knownDifficulty:false},()=>({roll:1,total:6,hit:false}));
 assert.ok(nodes(document.body).some(n=>n.textContent==='CD —'));assert.ok(!nodes(document.body).some(n=>n.className==='dnd-roll-chance'));
 nodes(document.body).find(n=>n.attrs['aria-label']==='Tirar D20').click();clock=1000;ui.tick();clock=2200;ui.tick();const result=nodes(document.body).find(n=>n.className==='dnd-roll-result is-failure');assert.ok(result.hidden);ui.close();
});
test('motor conectado al diálogo: cero dados al preparar y al cancelar; tirada al confirmar',()=>{
 const Engine=require('../juego/rules/dnd/fh-dnd-engine.js'),Combat=require('../juego/rules/dnd/fh-dnd-combat.js');
 let prepared,randomCalls=0,closed=false;
 globalThis.FHDndRollUI={create:()=>({request:(spec,run)=>{prepared={spec,run};return true;},tick(){},close(){closed=true;}})};globalThis.FH_DND_ROLL_TEXT=T;
 const state={dnd:Combat.initialState(sheet.createPilot())};
 const session=Engine.create({document:{},gameState:state,identity:{characterId:'self',rulesetId:'dnd'},sessionId:'roll',readPlayer:()=>({}),readMinute:()=>0,save(){},notice(){},random:()=>{randomCalls++;return .5;},targetPort:{read:()=>null,list:()=>[],canAttack:()=>false,receiveHit(){}}});
 for(let i=0;i<120;i++)session.tick();assert.equal(prepared,undefined);assert.equal(randomCalls,0);
 assert.equal(session.rollSkill('perception',15),true);assert.equal(randomCalls,0);assert.equal(prepared.spec.dc,15);
 const r=prepared.run();assert.equal(randomCalls,1);assert.equal(r.roll,11);
 assert.equal(session.rollSave('str',12).kind,'save');assert.equal(randomCalls,2);
 session.rollSkill('perception',12);state.dnd.revision++;assert.equal(prepared.run(),null);assert.equal(randomCalls,2);
 session.close();assert.ok(closed);delete globalThis.FHDndRollUI;delete globalThis.FH_DND_ROLL_TEXT;
});
test('navegador sin dado cargado no hace una tirada automática',()=>{
 const Engine=require('../juego/rules/dnd/fh-dnd-engine.js'),Combat=require('../juego/rules/dnd/fh-dnd-combat.js');let used=0;
 const session=Engine.create({document:{defaultView:{}},gameState:{dnd:Combat.initialState()},identity:{characterId:'self',rulesetId:'dnd'},sessionId:'missing',readPlayer:()=>({}),readMinute:()=>0,save(){},notice(){},random:()=>{used++;return .5;},targetPort:{read:()=>null,list:()=>[],canAttack:()=>false,receiveHit(){}}});
 assert.equal(session.rollSkill('perception',12),null);assert.equal(used,0);session.close();
});
test('motor ensamblado carga dado antes del motor y bloquea movimiento durante el diálogo',()=>{
 const {html}=require('./helpers/forest-engine.cjs')();const patched=require('../juego/core/fh-multimode-save-hook.js').patch(html,'https://example.test/');
 assert.ok(patched.indexOf('fh-dnd-roll-ui.js?v=20261130-target-feedback')<patched.indexOf('fh-dnd-engine.js?v=20261204-dnd-warlock-invocations'));
 assert.ok(patched.indexOf('vendor/cannon-es-0.20.0.js?v=20261130-target-feedback')<patched.indexOf('fh-dnd-dice-physics.js?v=20261130-target-feedback'));
 assert.ok(patched.indexOf('fh-dnd-dice-physics.js?v=20261130-target-feedback')<patched.indexOf('fh-dnd-roll-ui.js?v=20261130-target-feedback'));
 assert.ok(patched.includes('fh-dnd-roll-ui.css?v=20261130-target-feedback'));assert.ok(patched.includes('!window.FHDndRollUI?.isOpen()){if(!fhBarrierAdvance(dt))moveUpdate(dt);'));
});
test('ataque automático aplica una vez sin diálogo; alcance sigue siendo obligatorio',()=>{
 const Engine=require('../juego/rules/dnd/fh-dnd-engine.js'),Combat=require('../juego/rules/dnd/fh-dnd-combat.js');let requests=0,used=0,writes=0,hits=0,reachable=true;
 globalThis.FHDndRollUI={create:()=>({request(){requests++;},show(){},tick(){},close(){}})};globalThis.FH_DND_ROLL_TEXT=T;
 const state={dnd:Combat.initialState(sheet.createPilot())};
 const session=Engine.create({document:{},gameState:state,identity:{characterId:'self',rulesetId:'dnd'},sessionId:'attack-roll',readPlayer:()=>({}),readMinute:()=>0,save(){writes++;},notice(){},random:()=>{used++;return .5;},targetPort:{read:id=>id==='dummy'?{id,type:'training_dummy'}:null,list:()=>[{id:'dummy',type:'training_dummy'}],canAttack:()=>reachable,receiveHit(){hits++;}}});
 const result=session.attack('dummy');assert.equal(result.hit,true);assert.equal(used,2);assert.equal(writes,1);assert.equal(hits,1);assert.equal(requests,0);
 reachable=false;assert.equal(session.attack('dummy'),null);assert.equal(used,2);assert.equal(hits,1);
 session.close();delete globalThis.FHDndRollUI;delete globalThis.FH_DND_ROLL_TEXT;
});
test('lanzamiento manual, cancelación durante el movimiento y ecuación al detenerse',()=>{
 const {document}=dom();let clock=0,used=0;const ui=createUI({document,text:T,now:()=>clock,readHead:()=>({x:100,y:200})});const spec={label:'Atletismo',modifier:4,knownDifficulty:true,dc:14};
 ui.request(spec,()=>{used++;return {roll:12,modifier:4,total:16,success:true};});
 let roll=nodes(document.body).filter(n=>n.attrs['aria-label']==='Tirar D20').at(-1);roll.click();clock=300;ui.tick();assert.equal(used,0);assert.ok(nodes(document.body).some(n=>n.className==='dnd-roll-hint'&&n.textContent===T.rolling));
 nodes(document.body).filter(n=>n.textContent==='Cancelar').at(-1).click();clock=1500;ui.tick();assert.equal(used,0);
 ui.request(spec,()=>{used++;return {roll:12,modifier:4,total:16,success:true};});roll=nodes(document.body).filter(n=>n.attrs['aria-label']==='Tirar D20').at(-1);roll.click();clock=2500;ui.tick();
 assert.equal(used,1);assert.equal(roll.textContent,'12');assert.ok(nodes(document.body).some(n=>n.className==='dnd-roll-panel is-success'));assert.ok(nodes(document.body).some(n=>n.className==='dnd-roll-formula'&&n.textContent.includes('12 +4 = 16')));
 clock=3700;ui.tick();assert.equal(UI.isOpen(),false);assert.equal(used,1);ui.close();
});
test('movimiento reducido resuelve sin giro ni espera adicional',()=>{
 const {document}=dom();let used=0;const ui=createUI({document,text:T,reduced:()=>true,readHead:()=>({x:10,y:20})});ui.request({modifier:0,dc:10,knownDifficulty:true},()=>{used++;return {roll:3,total:3,success:false,modifier:0};});
 nodes(document.body).find(n=>n.attrs['aria-label']==='Tirar D20').click();assert.equal(used,1);assert.equal(UI.isOpen(),false);assert.ok(nodes(document.body).some(n=>n.className==='dnd-roll-result is-failure'&&!n.hidden));ui.close();
});
test('el diálogo dibuja el reposo físico y entrega esa cara sin reorientarlo',()=>{
 const {document}=dom(),baseCreate=document.createElement;const ctx=new Proxy({},{get:()=>()=>{}});
 document.createElement=tag=>{const node=baseCreate(tag);if(tag==='canvas')node.getContext=()=>ctx;return node;};
 const renderer=require('../juego/rules/dnd/fh-dnd-d20-renderer.js'),physics=require('../juego/rules/dnd/fh-dnd-dice-physics.js');
 let clock=0,used=0,drawn=[],selected;
 globalThis.FHDndD20Renderer={create:options=>{const r=renderer.create(options);return {draw:options=>{if(options.state)drawn.push(JSON.stringify(options.state));r.draw(options);}};}};
 const ui=createUI({document,text:T,physics,launchRandom:()=>.314159,now:()=>clock});
 ui.request({modifier:2,dc:10,knownDifficulty:true},dice=>{used++;selected=dice;return {roll:dice[0],total:dice[0]+2,modifier:2,success:dice[0]+2>=10};});
 const canvas=nodes(document.body).find(n=>n.tagName==='CANVAS'),button=nodes(document.body).find(n=>n.attrs['aria-label']==='Tirar D20');assert.ok(canvas);assert.equal(canvas.attrs['data-phase'],'ready');const ready=JSON.parse(drawn.at(-1));button.click();assert.deepEqual(JSON.parse(drawn.at(-1)).bodies,ready.bodies);
 clock=500;ui.tick();assert.equal(canvas.attrs['data-phase'],'rolling');assert.equal(used,0);
 for(let i=0;i<1800&&!used;i++){clock+=1000/120;ui.tick();}
 assert.equal(used,1);assert.equal(canvas.attrs['data-face'],String(selected[0]));assert.equal(canvas.attrs['data-phase'],'settled');
 const last=drawn.at(-1);assert.equal(drawn.at(-2),last);clock+=200;ui.tick();assert.equal(drawn.at(-1),last);assert.ok(button.children.includes(canvas));
 ui.close();delete globalThis.FHDndD20Renderer;
});
test('física ausente o fallo técnico no ejecutan ni reinician el lanzamiento',()=>{
 const {document}=dom();let used=0,launched=0;
 let ui=createUI({document,text:T,physics:null});ui.request({modifier:0},()=>used++);nodes(document.body).find(n=>n.attrs['aria-label']==='Tirar D20').click();assert.equal(used,0);assert.ok(nodes(document.body).some(n=>n.textContent===T.unavailable));ui.close();
 const other=dom();ui=createUI({document:other.document,text:T,physics:{launch:()=>{launched++;return {start(){},step:()=>({phase:'error',elapsed:1,dice:null,bodies:[]})};}}});
 ui.request({modifier:0},()=>used++);const button=nodes(other.document.body).find(n=>n.attrs['aria-label']==='Tirar D20');button.click();ui.tick();assert.equal(used,0);assert.equal(launched,1);assert.equal(button.disabled,true);assert.ok(nodes(other.document.body).some(n=>n.textContent===T.physicsError));ui.tick();assert.equal(launched,1);button.click();assert.equal(launched,1);ui.close();
});
test('arrastrar pasa impulso y dos cuerpos; el clic sintético no duplica el lanzamiento',()=>{
 const {document}=dom();let launches=[],impulses=[];
 const ui=createUI({document,text:T,reduced:()=>true,physics:{launch:options=>{launches.push(options);return {start:impulse=>impulses.push(impulse),step:()=>({phase:'error',elapsed:1,dice:null,bodies:[]})};}}});
 ui.request({modifier:0,advantage:true,disadvantage:false},()=>assert.fail('No debe resolver un fallo técnico'));
 const button=nodes(document.body).find(n=>n.attrs['aria-label']==='Tirar D20');
 button.events.pointerdown({clientX:100,clientY:100,pointerId:1});button.events.pointerup({clientX:160,clientY:70,preventDefault(){}});button.events.click({detail:1});
 assert.equal(launches.length,1);assert.equal(launches[0].count,2);assert.deepEqual(impulses,[{x:1,z:-.5}]);
 button.events.click({detail:1});assert.equal(launches.length,1);ui.close();
});

test('CD seguida de porcentaje sin etiquetas visibles ni explicación redundante',()=>{
 const {document}=dom(),ui=createUI({document,text:T});ui.request({label:'Percepción',modifier:2,dc:15,knownDifficulty:true},()=>null);
 const panel=nodes(document.body).find(n=>n.className==='dnd-roll-panel'),dc=panel.children.findIndex(n=>n.className==='dnd-roll-dc'),chance=panel.children[dc+1];
 assert.equal(panel.children[dc].textContent,'CD 15');assert.equal(chance.className,'dnd-roll-chance');assert.equal(chance.textContent,'40 %');
 assert.equal(chance.attrs['aria-label'],'Probabilidad de éxito: 40 %');
 assert.ok(!nodes(panel).some(n=>/Probabilidad|Incluye característica/.test(n.textContent)));ui.close();
});
test('Choice Throw elige antes del dado; cancelar y Escape notifican sin ejecutar',()=>{
 const {document,listeners}=dom();let selected=null,cancelled=0;const ui=createUI({document,text:T});
 assert.equal(ui.choose([{id:'athletics',label:'Atletismo'},{id:'acrobatics',label:'Acrobacias'}],id=>selected=id,()=>cancelled++),true);
 assert.equal(UI.isOpen(),true);assert.equal(ui.request({modifier:0,dc:12,knownDifficulty:true},()=>{}),false);
 const select=nodes(document.body).find(n=>n.className==='dnd-choice-select');select.value='acrobatics';nodes(document.body).find(n=>n.textContent===T.continue).click();assert.equal(selected,'acrobatics');assert.equal(UI.isOpen(),false);
 ui.choose([{id:'perception',label:'Percepción'}],()=>{},()=>cancelled++);listeners.keydown({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(cancelled,1);assert.equal(UI.isOpen(),false);ui.close();
});
test('focus terminado muestra solo éxito o fallo, ni siquiera el total propio',()=>{
 const {document}=dom();let clock=0;const ui=createUI({document,text:T,now:()=>clock,readHead:()=>({x:20,y:150})});
 ui.request({modifier:3,dc:12,knownDifficulty:true,outcomeOnly:true},()=>({roll:12,total:15,modifier:3,success:true}));nodes(document.body).find(n=>n.attrs['aria-label']==='Tirar D20').click();clock=1000;ui.tick();clock=2200;ui.tick();
 const result=nodes(document.body).find(n=>n.className==='dnd-roll-result is-success');assert.equal(result.children[0].hidden,true);assert.equal(result.children[0].textContent,'');assert.equal(result.children[1].textContent,'✓ ÉXITO');ui.close();
});
