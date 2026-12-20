'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),d='../juego/rules/dnd/';
const B=require(d+'fh-dnd-combat.js'),S=require(d+'fh-dnd-sheet.js'),Engine=require(d+'fh-dnd-engine.js');
const Doors=require(d+'fh-dnd-doors.js');globalThis.FHDndDoors=Doors;
function player(tools=[]){
 return S.createCharacter({name:'Ladrona',classId:'rogue',level:3,abilities:{str:14,dex:16,con:12,int:10,wis:12,cha:8},hp:20,armorClass:14,
  skillProficiencies:['athletics'],tools,hitDice:{sides:8,total:3,available:3},
  attacks:[{id:'dagger',name:'Daga',ability:'dex',proficient:true,damageDie:4,damageCount:1,damageType:'piercing',rangeFt:5}]});
}
// d20 fijo: random() devuelve (cara-1)/20.
function session(face,{tools=['thieves'],turns=null}={}){
 const game={dnd:B.initialState(player(tools))},notes=[];
 if(turns)game.dnd.creatureTurns=turns;
 const s=Engine.create({targetPort:{read:()=>null,list:()=>[],canAttack:()=>false,receiveHit(){}},gameState:game,
  identity:{characterId:'self',rulesetId:'dnd'},sessionId:'doors',readPlayer:()=>({}),readMinute:()=>0,save(){},notice:t=>notes.push(t),
  document:null,random:()=>(face-1)/20});
 return {s,game,notes};
}
const door=(extra={})=>({id:'d1',locked:true,keyId:'',...extra});
test('CD del editor: sin CD sólo llave; una CD sirve para ambos métodos; valores inválidos se ignoran',()=>{
 a.equal(Doors.spec(door()),null);
 a.equal(Doors.spec({...door({lockDC:15}),locked:false}),null);
 a.deepEqual({...Doors.spec(door({lockDC:15}))},{pick:15,force:15});
 a.deepEqual({...Doors.spec(door({lockDC:15,breakDC:20}))},{pick:15,force:20});
 a.deepEqual({...Doors.spec(door({breakDC:12}))},{pick:12,force:12});
 for(const bad of [0,41,'15',12.5,null])a.equal(Doors.spec(door({lockDC:bad})),null);
 a.equal(Doors.noise('force',true),'loud');a.equal(Doors.noise('pick',false),'faint');a.equal(Doors.noise('pick',true),'none');
});
test('ganzúa: DES + competencia con herramientas de ladrón contra la CD; se puede reintentar',()=>{
 // DES +3, competencia +2 = +5. 10+5=15 abre CD 15; 9+5=14 no.
 let {s,notes}=session(10),out=[];
 a.equal(s.doorCheck(door({lockDC:15}),{method:'pick',done:r=>out.push(r)}),true);
 a.equal(out[0].ok,true);a.equal(out[0].total,15);a.equal(out[0].noise,'none');a.match(notes.at(-1),/Abres la cerradura/);
 ({s,notes}=session(9));out=[];
 s.doorCheck(door({lockDC:15}),{method:'pick',done:r=>out.push(r)});
 a.equal(out[0].ok,false);a.equal(out[0].noise,'faint');a.match(notes.at(-1),/volver a intentarlo/);
 s.doorCheck(door({lockDC:15}),{method:'pick',done:r=>out.push(r)});a.equal(out.length,2);
 // Sin competencia sólo suma DES.
 ({s}=session(10,{tools:[]}));out=[];
 s.doorCheck(door({lockDC:15}),{method:'pick',done:r=>out.push(r)});a.equal(out[0].total,13);a.equal(out[0].ok,false);
});
test('forzar: FUE (Atletismo) contra breakDC y siempre hace ruido',()=>{
 const {s}=session(14),out=[];
 s.doorCheck(door({lockDC:10,breakDC:18}),{method:'force',done:r=>out.push(r)});
 // FUE +2, Atletismo +2: 14+4=18.
 a.equal(out[0].total,18);a.equal(out[0].ok,true);a.equal(out[0].dc,18);a.equal(out[0].noise,'loud');
});
test('puerta sin CD o abierta: el motor no interviene y queda la regla de la llave',()=>{
 const {s}=session(20);
 a.equal(s.doorCheck(door()),false);a.equal(s.doorSpec(door()),null);
 a.equal(s.doorCheck({...door({lockDC:10}),locked:false}),false);
});
test('en Rondas cada intento gasta la acción; sin acción o fuera de turno no se tira',()=>{
 const turns={version:1,order:['player'],at:0,round:1,active:true};
 const {s,game,notes}=session(20,{turns}),out=[];
 s.doorCheck(door({lockDC:10}),{method:'pick',done:r=>out.push(r)});
 a.equal(out.length,1);a.ok(game.dnd.creatureTurns.actionsUsed.includes('player'));
 a.equal(s.doorCheck(door({lockDC:10}),{method:'pick',done:r=>out.push(r)}),true);
 a.equal(out.length,1);a.match(notes.at(-1),/Ya usaste tu acción/);
 a.equal(Doors.actionState({creatureTurns:{active:true,order:['goblin','player'],at:0}}),'not-your-turn');
 a.equal(Doors.actionState({}),'free');
});
test('paralizado, inconsciente o a 0 PG no abre ni fuerza la puerta, en combate o fuera de él',()=>{
 const turns=()=>({version:1,order:['player'],at:0,round:1,active:true});
 for(const [label,hurt] of [['paralizado',p=>{p.conditions=['paralyzed'];}],['inconsciente',p=>{p.conditions=['unconscious'];}],
  ['incapacitado',p=>{p.conditions=['incapacitated'];}],['0 PG',p=>{p.hp=0;}]]){
  for(const t of [turns(),null]){
   const {s,game,notes}=session(20,{turns:t}),out=[];
   hurt(game.dnd.player);
   a.equal(Doors.actionState(game.dnd),'cannot-act',label);
   a.equal(s.doorCheck(door({lockDC:5}),{method:'force',done:r=>out.push(r)}),true,label);
   a.equal(out.length,0,label);a.match(notes.at(-1),/No puedes actuar/,label);
   if(t)a.ok(!(game.dnd.creatureTurns.actionsUsed||[]).includes('player'),label);
  }
 }
});
test('sesión: canInteract bloquea puertas y muebles con cerradura si no puede actuar',()=>{
 const {s,game}=session(20);
 a.equal(s.canInteract(),true);
 game.dnd.player.conditions=['stunned'];
 a.equal(s.canInteract(),false);a.match(s.cannotActText(),/No puedes actuar/);
 game.dnd.player.conditions=[];game.dnd.player.hp=0;
 a.equal(s.canInteract(),false);
 const hook=fs.readFileSync('juego/core/fh-multimode-save-hook.js','utf8');
 // Puertas (abrir, cerrar, llave, candado) y muebles con cerradura pasan por el mismo filtro.
 a.ok(hook.includes("\" if(window.FHDndCombatSession?.canInteract?.()===false){notice(window.FHDndCombatSession.cannotActText?.()||'',2200);return;}\\n\"+\n       \" if(fhLockSkip!==d.id&&window.FHLockables?.door(d,"));
 a.ok(hook.includes("if(window.FHLockables?.handles?.(item)&&window.FHDndCombatSession?.canInteract?.()===false)"));
});
test('vida del pueblo: una criatura que no puede actuar no camina ni abre puertas',()=>{
 const Best=require(d+'fh-dnd-bestiary.js');
 a.equal(Best.canAct({hp:5,conditions:[]}),true);
 for(const c of ['paralyzed','stunned','unconscious','petrified','incapacitated'])a.equal(Best.canAct({hp:5,conditions:[c]}),false,c);
 a.equal(Best.canAct({hp:0,conditions:[]}),false);
 a.ok(fs.readFileSync('juego/rules/dnd/fh-dnd-engine.js','utf8').includes('return a&&bestiary.canAct(a)&&assigned(a.life)'));
});
test('Lentitud: tras la acción adicional no queda acción para la puerta',()=>{
 const {s,game,notes}=session(20,{turns:{version:1,order:['player'],at:0,round:1,active:true,bonusActionsUsed:['player']}}),out=[];
 game.dnd.player.warlockEffects={slow:true};
 a.equal(Doors.actionState(game.dnd),'action-used');
 s.doorCheck(door({lockDC:5}),{method:'pick',done:r=>out.push(r)});
 a.equal(out.length,0);a.match(notes.at(-1),/Ya usaste tu acción/);
 delete game.dnd.player.warlockEffects;
 a.equal(Doors.actionState(game.dnd),'action');
});
test('editor y motor 3D: campos de CD, validación y parche de la puerta',()=>{
 const html=fs.readFileSync('index.html','utf8'),hook=fs.readFileSync('juego/core/fh-multimode-save-hook.js','utf8');
 a.ok(fs.readFileSync('juego/assets/fh-lock-editor.js','utf8').includes("'CD abrir (DES, herramientas de ladrón)'"));
 a.ok(html.includes("for(const field of ['lockDC','breakDC'])"));
 a.ok(hook.includes("'rules/dnd/fh-dnd-doors.js'"));
 a.ok(hook.includes('window.FHLockables?.lockedDoor(d,'));
 a.ok(hook.includes('lockDC:it.lockDC,breakDC:it.breakDC,lockProfile:it.lockProfile'));
});
