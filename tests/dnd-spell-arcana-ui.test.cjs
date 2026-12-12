'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const base='../juego/rules/dnd/';
class Element{
 constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.style={};this.attributes={};this.listeners={};this.dataset={};this._text='';this.checked=false;}
 append(...nodes){for(const n of nodes){if(typeof n==='object')n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children=[];this._value=undefined;this.append(...nodes);}
 set textContent(text){this._text=text;this.children=[];}
 get textContent(){return this._text+this.children.map(n=>typeof n==='string'?n:n.textContent).join('');}
 get parentElement(){return this.parent;}
 get selectedIndex(){return this.options.findIndex(o=>o.value===this.value);}
 set selectedIndex(i){this.value=this.options[i]?.value||'';}
 get options(){return this.tag==='select'?this.children:[];}
 get selected(){return this._selected??this.parent?.value===this.value;}
 set selected(v){this._selected=v;}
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
 const p=S.createCharacter({name:'Prueba',classId:'wizard',level:17,abilities:{str:10,dex:12,con:14,int:18,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5},{id:'bow',name:'Arco',ability:'dex',proficient:true,damageDie:8,damageCount:1,damageType:'piercing',rangeFt:80,longRangeFt:320,ranged:true}],spellcasting:{slots:{1:4,2:3,3:3,4:3,5:2,6:1,7:1,8:1,9:1},recovery:'long-rest',spells:['counterspell','silvery-barbs','xge-encarcelar-alma','clone','contingency','astral-projection','imprisonment','simulacrum','dream-of-the-blue-veil','prismatic-wall','cure-wounds'].map(id=>({id,ability:'int',dc:18,attackBonus:10}))}});
 const state=B.initialState(p);state.actors.foe=K.instantiate('ogre');state.actors.foe.hp=state.actors.foe.maxHp=100;state.actors.foe.creatureType='humanoid';state.actors.foe.mapParticipant={version:1,instanceId:'foe',relation:'hostile',position:{x:1,z:0,floor:0}};
 let working=M.recordSceneMagic(state,{id:'anchor',name:'Recipiente',targetId:'prop',point:{x:0,z:0,floor:0},mundane:true},true);Object.assign(state,working);
 const prompts=[],pickerCalls=[],answers=[],doc={createElement:tag=>new Element(tag,doc),createTextNode:text=>String(text),defaultView:{prompt:(text)=>{prompts.push(text);return answers.shift()??null;},confirm:()=>true}},host=new Element('host',doc),origin={x:0,z:0,floor:0};let panel,nonce=0,minute=1;
 const w={point:p=>p?{x:p.x,y:p.floor*4+(p.y||0),z:p.z}:null,playerPosition:()=>origin,canSee:()=>true,canAffect:()=>true,canOccupy:()=>true,canHear:()=>true,move:()=>()=>{}};
 const globals={FHDndSpellActions:M,FHDndContent2014:D,FH_DND_SPELL_TEXT:ST,FH_DND_CONTENT_TEXT:require(base+'fh-dnd-content-strings.js'),FHDndSpellProfile:require(base+'fh-dnd-spell-profile.js'),FHDndFeyStep:{picker:(doc,world,from,confirm,config)=>{pickerCalls.push({...config,confirm});return ()=>{};}},FHDndSpellPicker:{open:config=>{pickerCalls.push(config);return ()=>{};}}};
 const context=vm.createContext({globalThis:globals,state,host,doc,participants:{distance:(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)/.3048},teleportWorld:w,zoneWorld:w,participantMap:{canReach:()=>true},practiceMap:{canTraverse:()=>true},player:()=>origin,mapIds:()=>Object.keys(state.actors),mapActor:id=>state.actors[id],creatureLabel:x=>x.bestiaryId,capacities:require(base+'fh-dnd-capacities.js'),combat:B,readMinute:()=>minute,sessionId:'control-ui',sequence:nonce,random:()=>0,time:{action(){minute+=.1;panel.update();},wait:()=>true},advanceMinutes(n){minute+=n;panel.update();},closeFeyPicker:null,mapPositionOccupied:()=>false,readPlayer:()=>origin,motion:null,
  syncMapSelect:(el,items,placeholder)=>{const old=el.value,empty=new Element('option',doc);empty.value='';empty.textContent=placeholder;const choices=items.map(i=>{const o=new Element('option',doc);o.value=i.id;o.textContent=i.label;return o;});el.replaceChildren(empty,...choices);el.value=items.some(i=>i.id===old)?old:'';},
  updateHud:()=>panel.update(),commitCreature:n=>{Object.keys(state).forEach(k=>delete state[k]);Object.assign(state,n);panel.update();}});
 const engine=fs.readFileSync(require.resolve(base+'fh-dnd-engine.js'),'utf8'),from=engine.indexOf('  function mountSceneMagic(host)'),to=engine.indexOf('  function mountUndying(host)',from);panel=vm.runInContext(engine.slice(from,to)+';mountSceneMagic(host)',context);panel.update();
 const label=name=>nodes(host).find(e=>e.attributes['aria-label']===name),button=name=>nodes(host).find(e=>e.tag==='button'&&e.textContent===name);
 const select=id=>{label(ST.controlSpell).value='class|'+id;label(ST.controlSpell).onchange();};
 return {state,host,prompts,pickerCalls,answers,ST,label,button,select,refresh:()=>panel.update(),M};
}



const prepare=(s,id,target='player')=>{s.select(id);s.label('Participante o blanco').value=target;s.label('Confirmo los componentes requeridos').checked=true;s.label(s.ST.sceneCost).checked=true;};
test('Contrahechizo recoge nivel y detonante desde el panel existente',()=>{const s=setup();prepare(s,'counterspell','foe');s.answers.push('3');s.button(s.ST.controlCast).onclick();a.equal(s.state.lastSpell?.scene.mode,'counter',s.host.textContent);a.equal(s.state.lastSpell.scene.success,true);a.equal(s.state.player.features.capacityUses['class:slot:3'],1);});
test('cancelar nivel de Contrahechizo conserva la partida',()=>{const s=setup();prepare(s,'counterspell','foe');const before=JSON.stringify(s.state);s.answers.push(null);s.button(s.ST.controlCast).onclick();a.equal(JSON.stringify(s.state),before);});
test('Silvery Barbs repite d20 y selecciona beneficiario',()=>{const s=setup();prepare(s,'silvery-barbs','foe');s.answers.push('1','15','5','15','1');s.button(s.ST.controlCast).onclick();a.equal(s.state.lastSpell?.scene.mode,'barbs',s.host.textContent);a.equal(s.state.lastSpell.scene.face,1);a.ok(s.state.player.warlockEffects['silvery-barbs'].nextD20);});
test('Clon prepara el recipiente y registra la maduración',()=>{const s=setup();prepare(s,'clone');s.answers.push('1');s.button(s.ST.controlCast).onclick();a.equal(s.state.lastSpell?.scene.mode,'clone',s.host.textContent);a.ok(s.state.sceneMagic.find(e=>e.name==='clone').taskEffect.data.matures>172800);});
test('Contingencia reserva conjuro y estatuilla desde el flujo normal',()=>{const s=setup();prepare(s,'contingency');s.answers.push('1','1','1','Al resultar herido');s.button(s.ST.controlCast).onclick();a.equal(s.state.lastSpell?.scene.mode,'contingency',s.host.textContent);a.equal(s.state.player.features.capacityUses['class:slot:6'],1);a.equal(s.state.player.features.capacityUses['class:slot:1'],1);});
test('Proyección astral usa grupo y ofrece retorno sin otro espacio',()=>{const s=setup();prepare(s,'astral-projection');s.button(s.ST.controlCast).onclick();a.equal(s.state.lastSpell?.scene.mode,'astral',s.host.textContent);a.equal(s.state.player.scenePlane,'astral');s.answers.push('1');s.button(s.ST.taskControl).onclick();a.equal(s.state.lastTask?.kind,'return-all',s.host.textContent);a.equal(s.state.player.scenePlane,'material');a.equal(s.state.player.features.capacityUses['class:slot:9'],1);});
test('Aprisionamiento permite elegir variante, dados de golpe y liberación',()=>{const s=setup();prepare(s,'imprisonment','foe');s.answers.push('1','2','7','Al sonar la campana');s.button(s.ST.controlCast).onclick();a.equal(s.state.lastSpell?.scene.mode,'prison',s.host.textContent);a.ok(s.state.actors.foe.arcanaSeal);s.answers.push('1');s.button(s.ST.taskControl).onclick();a.equal(s.state.actors.foe.arcanaSeal,undefined,s.host.textContent);});
test('Simulacro se coloca después de confirmar los materiales y las doce horas',()=>{const s=setup();prepare(s,'simulacrum','foe');s.button(s.ST.controlCast).onclick();a.equal(s.pickerCalls.length,1,s.host.textContent);s.pickerCalls[0].confirm({x:-1.3,z:0,floor:0});a.equal(s.state.lastSpell?.scene.mode,'simulacrum',s.host.textContent);a.equal(s.state.actors['simulacrum-1'].maxHp,50);});
test('Velo azul elige destino y completa el viaje con el reloj',()=>{const s=setup();prepare(s,'dream-of-the-blue-veil');s.answers.push('world:other');s.button(s.ST.controlCast).onclick();s.pickerCalls[0].confirm({x:10,z:0,floor:0});a.equal(s.state.lastSpell?.scene.mode,'veil',s.host.textContent);s.M.syncArcana(s.state,{point:p=>({x:p.x,y:p.y||0,z:p.z}),playerPosition:()=>({x:0,z:0,floor:0})},372,()=>0);a.equal(s.state.player.scenePlane,'world:other');});
test('Muro prismático reúne centro y orientación antes de gastar',()=>{const s=setup();prepare(s,'prismatic-wall');const before=JSON.stringify(s.state);s.answers.push('1','20','20','1');s.button(s.ST.controlCast).onclick();a.equal(s.pickerCalls.length,1,s.host.textContent);s.pickerCalls[0].confirm({x:5,z:0,floor:0});a.equal(JSON.stringify(s.state),before);a.equal(s.pickerCalls.length,2);s.pickerCalls[1].confirm({x:5,z:1,floor:0});a.equal(s.state.lastSpell?.scene.mode,'prism',s.host.textContent);a.equal(s.state.player.features.capacityUses['class:slot:9'],1);});
