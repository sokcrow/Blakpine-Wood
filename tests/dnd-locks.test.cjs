'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat.js'),S=require(d+'fh-dnd-sheet.js'),Engine=require(d+'fh-dnd-engine.js');
const L=require(d+'fh-dnd-locks.js');globalThis.FHDndLocks=L;
const K=require('../juego/assets/fh-lockables.js');

function session(face,{tools=['thieves'],turns=null}={}){
 const p=S.createCharacter({name:'Ladrona',classId:'rogue',level:3,abilities:{str:14,dex:16,con:12,int:10,wis:12,cha:8},hp:20,armorClass:14,
  skillProficiencies:['athletics'],tools,hitDice:{sides:8,total:3,available:3},
  attacks:[{id:'dagger',name:'Daga',ability:'dex',proficient:true,damageDie:4,damageCount:1,damageType:'piercing',rangeFt:5}]});
 const game={dnd:B.initialState(p)};if(turns)game.dnd.creatureTurns=turns;
 const s=Engine.create({targetPort:{read:()=>null,list:()=>[],canAttack:()=>false,receiveHit(){}},gameState:game,
  identity:{characterId:'self',rulesetId:'dnd'},sessionId:'locks',readPlayer:()=>({}),readMinute:()=>0,save(){},notice(){},document:null,random:()=>(face-1)/20});
 return {s,game};
}
// Contexto falso del motor: elige siempre la opción indicada.
function ctx(state,{session=null,pick=null}={}){
 const log={notes:[],anim:[],contents:0,saves:0,noise:[]};
 const sess=session&&{...session,chooseLock:(list,run)=>{log.choices=list.map(x=>x.id);run(pick&&list.some(x=>x.id===pick)?pick:list[0].id);return true;}};
 return {log,c:{state,defs:[],session:sess,notice:t=>log.notes.push(t),save:()=>log.saves++,renderInventory(){},animate:(id,open)=>log.anim.push([id,open]),
  contents:()=>log.contents++,onNoise:n=>log.noise.push(n)}};
}
const game=()=>({inventory:[],flags:{},doors:{}});
const chest=(extra={})=>({id:'c1',type:'misc',modelId:'arcon_reforzado_medieval',x:1,y:1,...extra});

test('perfiles por tipo: cada objeto sólo admite los métodos que tienen sentido',()=>{
 a.equal(L.profileId(chest()),'chest');
 a.equal(L.profileId({type:'misc',modelId:'armario_rustico_medieval'}),'wardrobe');
 a.equal(L.profileId({type:'door',variant:'wood'}),'door-wood');
 a.equal(L.profileId({type:'door',variant:'glass'}),'door-glass');
 a.equal(L.profileId({kind:'door',family:'garage'}),'door-garage');
 a.equal(L.profileId({type:'door',architectureSkin:'puerta_electronica_reja'}),'door-electronic');
 a.equal(L.profileId({type:'door',lockProfile:'portcullis'}),'portcullis');
 a.equal(L.profileId({type:'misc',modelId:'baul_viaje_medieval'}),'chest');
 a.equal(L.profileId({type:'misc',modelId:'comoda_cajones_medieval'}),'drawer');
 a.equal(L.profileId({type:'misc',modelId:'silla_madera'}),null);
 // Un rastrillo no admite ganzúa aunque el DM ponga CD de cerradura: sólo levantarlo.
 const [gate]=L.layers({type:'door',lockProfile:'portcullis',locked:true,lockDC:12,breakDC:20});
 a.deepEqual({...gate.dcs},{lift:20});
 const [card]=L.layers({type:'door',architectureSkin:'puerta_electronica_opaca',locked:true,lockDC:12});
 a.deepEqual({...card.dcs},{});
 a.equal(L.PROFILES['door-glass'].hasp,false);a.equal(L.PROFILES.chest.hasp,true);a.equal(L.PROFILES.portcullis.hasp,false);
});
test('capas: el candado va por fuera de la cerradura propia; una sola CD vale para ambos métodos',()=>{
 const item=chest({locked:true,lockDC:14,keyId:'llave_cofre',padlock:{keyId:'llave_candado',pickDC:12}});
 const [outer,inner]=L.layers(item);
 a.equal(outer.kind,'padlock');a.deepEqual({...outer.dcs},{pick:12,force:12});
 a.equal(inner.kind,'builtin');a.deepEqual({...inner.dcs},{pick:14,force:14});
 a.deepEqual(L.options(outer,['llave_candado']),['key','pick','force']);
 a.deepEqual(L.options(inner,[]),['pick','force']);
 a.deepEqual({...L.outcome(outer,'pick',true)},{ok:true,removePadlock:true,toInventory:true,noise:'none'});
 a.equal(L.outcome(outer,'force',true).toInventory,false);
 a.equal(L.outcome(inner,'force',true).broken,true);
 a.equal(L.outcome(inner,'pick',false).noise,'faint');
});
test('cofre: cerrado con llave, se abre con tirada, anima la tapa y entrega su contenido',()=>{
 const {s}=session(15),state=game();
 const item=chest({locked:true,lockDC:15});
 let {c,log}=ctx(state,{session:s,pick:'pick'});
 a.deepEqual(K.useFurniture(item,c),{ok:true,pending:true});
 a.deepEqual(log.choices,['pick','force']);
 a.equal(state.locks.c1.locked,false);a.equal(log.anim.length,0);
 ({c,log}=ctx(state,{session:s}));
 a.deepEqual(K.useFurniture(item,c),{ok:true,open:true});
 a.deepEqual(log.anim,[['c1',true]]);a.equal(log.contents,1);
 a.deepEqual(K.useFurniture(item,c),{ok:true,open:false});a.deepEqual(log.anim.at(-1),['c1',false]);
});
test('candado: con su llave se quita y va al inventario; se puede poner en otro cofre',()=>{
 const state=game();state.inventory.push('llave_candado');
 const first=chest({padlock:{keyId:'llave_candado',pickDC:18,name:'Candado de hierro'}}),second=chest({id:'c2'});
 let {c,log}=ctx(state);// Sin sesión D&D (Legacy) la llave sigue valiendo.
 K.useFurniture(first,c);
 a.equal(state.locks.c1.padlock,null);
 const [pad]=K.carriedPadlocks(state);
 a.match(pad,/^candado_\d+$/);a.deepEqual(state.padlocks[pad],{name:'Candado de hierro',keyId:'llave_candado',pickDC:18,breakDC:null});
 a.ok(c.defs.some(x=>x.id===pad&&x.kind==='tool'));
 // Con un candado encima, el segundo cofre ofrece abrir o poner el candado.
 ({c,log}=ctx(state,{pick:'pad:'+pad}));
 c.session={chooseLock:(list,run)=>{log.choices=list.map(x=>x.id);run('pad:'+pad);return true;}};
 K.useFurniture(second,c);
 a.deepEqual(log.choices,['open','pad:'+pad]);
 a.equal(state.locks.c2.padlock.keyId,'llave_candado');a.ok(!state.inventory.includes(pad));
 // Quien no tiene la llave ni sesión D&D no puede abrirlo.
 const other=game();other.locks=state.locks;other.padlocks={};
 ({c,log}=ctx(other));K.useFurniture(second,c);
 a.match(log.notes.at(-1),/candado/i);a.ok(other.locks.c2.padlock);
});
test('candado sin llave: herramientas de ladrón contra su CD; romperlo lo destruye',()=>{
 let {s}=session(10),state=game();
 let item=chest({padlock:{keyId:'otra',pickDC:15}});
 let {c,log}=ctx(state,{session:s,pick:'pick'});
 K.useFurniture(item,c);
 a.equal(state.locks.c1.padlock,null);a.equal(K.carriedPadlocks(state).length,1);
 ({s}=session(9));state=game();item=chest({padlock:{keyId:'otra',pickDC:15}});
 ({c,log}=ctx(state,{session:s,pick:'pick'}));K.useFurniture(item,c);
 a.ok(state.locks.c1.padlock);a.deepEqual(log.noise,['faint']);
 ({s}=session(20));({c,log}=ctx(state,{session:s,pick:'force'}));K.useFurniture(item,c);
 a.equal(state.locks.c1.padlock,null);a.equal(K.carriedPadlocks(state).length,0);a.deepEqual(log.noise,['loud']);
});
test('inventario lleno: no se puede guardar el candado abierto',()=>{
 const state=game();state.inventory=['a','b','c','d','e','f','g','llave'];
 const {c,log}=ctx(state);
 K.useFurniture(chest({padlock:{keyId:'llave'}}),c);
 a.ok(state.locks.c1.padlock);a.match(log.notes.at(-1),/inventario está lleno/);
});
test('puertas: candado en la argolla y cerradura por perfil; electrónica sólo con tarjeta',()=>{
 const {s}=session(20),state=game();
 let {c,log}=ctx(state,{session:s,pick:'force'});
 const opened=[];c.unlockDoor=out=>opened.push(out);
 a.equal(K.lockedDoor({id:'d1',type:'door',variant:'wood',locked:true,lockDC:15},c),true);
 a.equal(opened.length,1);
 ({c,log}=ctx(state,{session:s}));
 a.equal(K.lockedDoor({id:'d2',kind:'door',architectureSkin:'puerta_electronica_opaca',locked:true,lockDC:10},c),true);
 a.match(log.notes.at(-1),/tarjeta o código/);
 a.equal(K.lockedDoor({id:'d3',type:'door',variant:'wood',locked:true},c),false);
 // Puerta con candado: se atiende antes que la puerta.
 ({c,log}=ctx(state,{session:s,pick:'force'}));
 a.equal(K.door({id:'d4',kind:'door',variant:'wood',open:false,locked:false,padlock:{pickDC:12}},c),true);
 a.equal(state.locks.d4.padlock,null);
 a.equal(K.door({id:'d5',kind:'door',variant:'wood',open:false,locked:false},c),false);
});
test('Rondas: cada tirada gasta la acción; la llave no',()=>{
 const turns={version:1,order:['player'],at:0,round:1,active:true};
 const {s,game:g}=session(20,{turns}),state=game();
 const {c,log}=ctx(state,{session:s,pick:'pick'});
 K.useFurniture(chest({locked:true,lockDC:10}),c);
 a.ok(g.dnd.creatureTurns.actionsUsed.includes('player'));
 K.useFurniture(chest({id:'c9',locked:true,lockDC:10}),c);
 a.equal(state.locks.c9.locked,true);
});
test('paralizado o a 0 PG no abre cerraduras ni candados con tirada',()=>{
 for(const t of [{version:1,order:['player'],at:0,round:1,active:true},null]){
  for(const hurt of [p=>{p.conditions=['paralyzed'];},p=>{p.hp=0;}]){
   const {s,game:g}=session(20,{turns:t}),state=game();
   hurt(g.dnd.player);
   a.equal(L.actionState(g.dnd),'cannot-act');
   const {c}=ctx(state,{session:s,pick:'force'});
   K.useFurniture(chest({locked:true,lockDC:5}),c);
   a.notEqual(state.locks?.c1?.locked,false);
   if(t)a.ok(!(g.dnd.creatureTurns.actionsUsed||[]).includes('player'));
  }
 }
 a.equal(L.actionState({}),'free');
});
test('el mapa: los muebles con cerradura reciben interacción; el motor parchea estado y GLB',()=>{
 const map={floors:[{items:[chest(),{id:'s',type:'chair',modelId:'silla_madera',x:0,y:0},chest({id:'c3',interact:{id:'x',verb:'search',label:'Buscar',effects:[]}})]}]};
 a.equal(K.upgradeMap(map),1);a.equal(map.floors[0].items[0].interact.verb,'open');a.equal(map.floors[0].items[1].interact,undefined);
 const hook=fs.readFileSync('juego/core/fh-multimode-save-hook.js','utf8'),bridge=fs.readFileSync('juego/assets/fh-glb-bridge.js','utf8');
 for(const s of ["'rules/dnd/fh-dnd-locks.js'","'assets/fh-lockables.js'",'window.FHLockables?.useFurniture(item,','window.FHLockables?.door(d,',
  'locks:structuredClone(initial.locks||{})','window.FHLockables?.registerDefs(GameState,itemDefs)','window.FHLockables?.upgradeMap(DATA)'])a.ok(hook.includes(s),s);
 a.ok(bridge.includes('FHLockables?.applyVisual?.(item.id, target'));
});
test('modelos: el arcón tiene tapa y el armario dos hojas como piezas móviles',()=>{
 const nodes=f=>{const b=fs.readFileSync('forest-horror/biblioteca/modelos_glb/'+f+'.glb'),l=b.readUInt32LE(12);return JSON.parse(b.toString('utf8',20,20+l)).nodes.map(n=>n.name);};
 a.ok(nodes('arcon_reforzado_medieval').includes('TAPA_PIVOTE'));
 a.ok(['HOJA_IZQ','HOJA_DER'].every(n=>nodes('armario_rustico_medieval').includes(n)));
 a.ok(nodes('baul_viaje_medieval').includes('TAPA_PIVOTE'));a.ok(nodes('comoda_cajones_medieval').includes('CAJON'));
 // Pose: abrir y cerrar vuelve a la posición de reposo.
 const node={rotation:{x:0,y:0},position:{z:0},userData:{}},group={getObjectByName:n=>n==='TAPA_PIVOTE'?node:null};
 K.pose(group,true,1);a.equal(node.rotation.x,-1.25);K.pose(group,false,1);a.equal(node.rotation.x,0);
});
test('poner candado en una puerta y verlo colgado de la argolla del modelo',async()=>{
 const state=game();state.padlocks={candado_1:{name:'Candado',keyId:'k',pickDC:12,breakDC:null}};state.inventory=['candado_1'];
 const {c,log}=ctx(state);c.session={chooseLock:(list,run)=>{log.choices=list.map(x=>x.id);run('pad:candado_1');return true;}};
 a.equal(K.door({id:'dp',kind:'door',variant:'wood',open:false,locked:false},c),true);
 a.deepEqual(log.choices,['door','pad:candado_1']);a.equal(state.locks.dp.padlock.id,'candado_1');
 // Cristal: sin argolla, no se ofrece.
 state.inventory.push('candado_1');state.padlocks.candado_1={name:'Candado'};
 a.equal(K.door({id:'dg',kind:'door',variant:'glass',open:false,locked:false},c),false);
 // Visual: el modelo del candado se añade al nodo ARGOLLA y se quita al abrirlo.
 const kids=[],hasp={userData:{},add:m=>kids.push(m),remove:m=>kids.splice(kids.indexOf(m),1),getObjectByName:n=>kids.find(k=>k.name===n)};
 const group={getObjectByName:n=>n==='ARGOLLA'?hasp:null};
 globalThis.FHAssets={instance:async()=>({name:''})};
 K.showPadlock(group,true);await new Promise(r=>setTimeout(r,5));
 a.equal(kids.length,1);a.equal(kids[0].name,'fh-padlock');
 K.showPadlock(group,false);a.equal(kids.length,0);
 delete globalThis.FHAssets;
});
test('puerta de celda: modelo de barrotes, perfil de celda y argolla en las hojas de puerta',()=>{
 a.equal(L.profileId({type:'door',variant:'glass',architectureSkin:'puerta_celda'}),'door-cell');
 const cat=JSON.parse(fs.readFileSync('forest-horror/biblioteca/arquitectura/catalogo_arquitectura.json','utf8')).architecture.find(x=>x.id==='puerta_celda');
 a.equal(cat.variant,'glass');a.equal(cat.visibility,'see_through');
 const b=fs.readFileSync('forest-horror/biblioteca/arquitectura/modelos_glb/puerta_celda.glb'),l=b.readUInt32LE(12);
 a.deepEqual(JSON.parse(b.toString('utf8',20,20+l)).nodes.map(n=>n.name).sort(),['HOJA_PIVOTE','MARCO_FIJO']);
 const skins=fs.readFileSync('juego/assets/fh-architecture-skins.js','utf8');
 a.ok(skins.includes("if(it.architectureSkin==='puerta_celda')return d.family==='single'&&d.transparent?'puerta_celda':null;"));
 a.ok(skins.includes("mountHasp(leaves[0],d,it);"));
});
