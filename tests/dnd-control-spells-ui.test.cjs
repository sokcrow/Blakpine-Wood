'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const base='../juego/rules/dnd/';
class Element{
 constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.style={};this.attributes={};this.listeners={};this._text='';this.checked=false;}
 append(...nodes){for(const n of nodes){if(typeof n==='object')n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children=[];this._value=undefined;this.append(...nodes);}
 set textContent(text){this._text=text;this.children=[];}
 get textContent(){return this._text+this.children.map(n=>typeof n==='string'?n:n.textContent).join('');}
 get parentElement(){return this.parent;}
 get selectedIndex(){return this.options.findIndex(o=>o.value===this.value);}
 set selectedIndex(i){this.value=this.options[i]?.value||'';}
 get options(){return this.tag==='select'?this.children:[];}
 get selectedOptions(){return this.options.filter(n=>n.value===this.value);}
 get value(){return this._value??(this.tag==='select'?this.options[0]?.value:'')??'';}
 set value(v){this._value=String(v);}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,fn){this.listeners[k]=fn;}
 focus(){}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
}
const nodes=e=>[e,...e.children.filter(n=>typeof n==='object').flatMap(nodes)];
function setup(){
 const S=require(base+'fh-dnd-sheet.js'),B=require(base+'fh-dnd-combat.js'),M=require(base+'fh-dnd-spell-actions.js'),D=require(base+'fh-dnd-content-2014.js'),K=require(base+'fh-dnd-bestiary.js'),ST=require(base+'fh-dnd-spell-strings.js');
 const p=S.createCharacter({name:'Prueba',classId:'wizard',level:17,abilities:{str:10,dex:12,con:14,int:18,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{2:3,3:3,4:3,5:2,6:1,7:1,8:1,9:1},recovery:'long-rest',spells:['bestow-curse','confusion','compulsion','polymorph','alter-self','arcane-eye','conjure-elemental','speak-with-dead'].map(id=>({id,ability:'int',dc:18,attackBonus:10}))}});
 const state=B.initialState(p);state.actors.foe=K.instantiate('ogre');state.actors.foe.hp=state.actors.foe.maxHp=100;state.actors.foe.mapParticipant={version:1,instanceId:'foe',relation:'hostile',position:{x:1,z:0,floor:0}};
 const prompts=[],pickerCalls=[],answers=[],doc={createElement:tag=>new Element(tag,doc),createTextNode:text=>String(text),defaultView:{prompt:(text)=>{prompts.push(text);return answers.shift()??null;},confirm:()=>true}},host=new Element('host',doc),origin={x:0,z:0,floor:0};let panel,nonce=0;
 const w={point:p=>p?{x:p.x,y:p.floor*4+(p.y||0),z:p.z}:null,playerPosition:()=>origin,canSee:()=>true,canAffect:()=>true,canOccupy:()=>true,canHear:()=>true};
 const globals={FHDndSpellActions:M,FHDndContent2014:D,FH_DND_SPELL_TEXT:ST,FH_DND_CONTENT_TEXT:require(base+'fh-dnd-content-strings.js'),FHDndSpellProfile:require(base+'fh-dnd-spell-profile.js'),FHDndSpellPicker:{open:config=>{pickerCalls.push(config);return ()=>{};}}};
 const context=vm.createContext({globalThis:globals,state,host,doc,participants:{distance:(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)/.3048},teleportWorld:w,zoneWorld:w,participantMap:{canReach:()=>true},practiceMap:{canTraverse:()=>true},player:()=>origin,mapIds:()=>Object.keys(state.actors),mapActor:id=>state.actors[id],creatureLabel:x=>x.bestiaryId,capacities:require(base+'fh-dnd-capacities.js'),combat:B,readMinute:()=>1,sessionId:'control-ui',sequence:nonce,random:()=>0,time:{action(){},wait:()=>true},advanceMinutes(){},closeFeyPicker:null,mapPositionOccupied:()=>false,readPlayer:()=>origin,motion:null,
  syncMapSelect:(el,items,placeholder)=>{const old=el.value,empty=new Element('option',doc);empty.value='';empty.textContent=placeholder;const choices=items.map(i=>{const o=new Element('option',doc);o.value=i.id;o.textContent=i.label;return o;});el.replaceChildren(empty,...choices);el.value=items.some(i=>i.id===old)?old:'';},
  updateHud:()=>panel.update(),commitCreature:n=>{Object.keys(state).forEach(k=>delete state[k]);Object.assign(state,n);panel.update();}});
 const engine=fs.readFileSync(require.resolve(base+'fh-dnd-engine.js'),'utf8'),from=engine.indexOf('  function mountSceneMagic(host)'),to=engine.indexOf('  function mountUndying(host)',from);panel=vm.runInContext(engine.slice(from,to)+';mountSceneMagic(host)',context);panel.update();
 const label=name=>nodes(host).find(e=>e.attributes['aria-label']===name),button=name=>nodes(host).find(e=>e.tag==='button'&&e.textContent===name);
 const select=id=>{label(ST.controlSpell).value='class|'+id;label(ST.controlSpell).onchange();};
 return {state,host,prompts,pickerCalls,answers,ST,label,button,select};
}
test('el panel real ofrece niveles disponibles y lanza una maldición de nivel 5 sin gasto de invocación',()=>{
 const s=setup();s.select('bestow-curse');s.label(s.ST.controlMethod).value='class:slot:5';s.label('Participante o blanco').value='foe';s.label('Confirmo los componentes requeridos').checked=true;s.answers.push('2');s.button(s.ST.controlCast).onclick();a.equal(s.state.lastSpell?.spellId,'bestow-curse',s.host.textContent);a.equal(s.state.player.features.capacityUses['class:slot:5'],1);a.equal(s.state.actors.foe.warlockEffects['bestow-curse'].mode,'attacks');a.equal(s.state.actors.foe.warlockEffects['bestow-curse'].concentrating,false);
});
test('cancelar la elección de maldición conserva estado, espacios y acciones',()=>{const s=setup();s.select('bestow-curse');s.label('Participante o blanco').value='foe';s.label('Confirmo los componentes requeridos').checked=true;const before=JSON.stringify(s.state);s.answers.push(null);s.button(s.ST.controlCast).onclick();a.equal(JSON.stringify(s.state),before);});
test('Confusión abre el selector del mapa sin preguntar una lista de blancos y confirmar cobra una sola vez',()=>{
 const s=setup();s.select('confusion');s.label(s.ST.controlMethod).value='class:slot:5';s.label('Confirmo los componentes requeridos').checked=true;const before=JSON.stringify(s.state);s.button(s.ST.controlCast).onclick();a.equal(s.pickerCalls.length,1,s.host.textContent);a.equal(s.prompts.length,0);a.equal(JSON.stringify(s.state),before);s.pickerCalls[0].confirm({point:{x:1,z:0,floor:0}});a.equal(s.state.lastSpell.spellId,'confusion',s.host.textContent);a.equal(s.state.player.features.capacityUses['class:slot:5'],1);a.equal(s.state.lastSpell.area.size,15*.3048);
});
test('la ruta de Alterar el propio aspecto usa el espacio seleccionado y expone los controles posteriores',()=>{const s=setup();s.select('alter-self');s.label('Confirmo los componentes requeridos').checked=true;s.answers.push('1');s.button(s.ST.controlCast).onclick();a.equal(s.state.player.warlockEffects?.['alter-self']?.form,'aquatic',s.host.textContent);a.equal(s.state.player.features.capacityUses['class:slot:2'],1);});
