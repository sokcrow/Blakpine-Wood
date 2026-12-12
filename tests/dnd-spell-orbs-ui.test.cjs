'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const base='../juego/rules/dnd/',M=require(base+'fh-dnd-spell-actions.js'),H=require(base+'fh-dnd-spell-weapons.js'),B=require(base+'fh-dnd-combat.js'),S=require(base+'fh-dnd-sheet.js'),K=require(base+'fh-dnd-bestiary.js'),D=require(base+'fh-dnd-content-2014.js');
class Element{
 constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.style={};this.attributes={};this.listeners={};this._text='';this.checked=false;}
 append(...nodes){for(const n of nodes){if(typeof n==='object')n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children=[];this._value=undefined;this.append(...nodes);}
 set textContent(text){this._text=text;this.children=[];}
 get textContent(){return this._text+this.children.map(n=>typeof n==='string'?n:n.textContent).join('');}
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
function setup(ids=['xge-corona-de-estrellas','xge-meteoritos-diminutos-de-melf']){
 const p=S.createCharacter({name:'Prueba',classId:'wizard',level:17,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{2:3,3:3,7:1,8:1,9:1},recovery:'long-rest',spells:ids.map(id=>({id,ability:'int',dc:17,attackBonus:9}))}});
 let state=B.initialState(p);state.actors.foe=K.instantiate('ogre');state.actors.foe.hp=state.actors.foe.maxHp=1000;state.actors.foe.mapParticipant={version:1,instanceId:'foe',relation:'hostile',position:{x:5,z:0,floor:0}};
 const doc={createElement:tag=>new Element(tag,doc),createTextNode:text=>String(text),addEventListener(){},removeEventListener(){},defaultView:{}},host=new Element('host',doc);doc.body=new Element('body',doc);
 const world={point:p=>p?{x:p.x,y:p.y||0,z:p.z}:null,playerPosition:()=>({floor:0,x:0,z:0}),canSee:()=>true,canAffect:()=>true,pick:(x,z)=>({floor:0,x:4+(x||0),z:z||0}),previewArea(){}};
 const ST=require(base+'fh-dnd-spell-strings.js'),T=require(base+'fh-dnd-bestiary-strings.js'),notices=[];let nonce=0,minute=1,close;
 const context=vm.createContext({FHDndContent2014:D,FHDndCombat:B,FHDndBestiary:K,FHDndSpellActions:M,FHDndSpellWeapons:H,FHDndSpellOrbs:require(base+'fh-dnd-spell-orbs.js'),FHDndSpellProfile:require(base+'fh-dnd-spell-profile.js'),FHDndSpellSpatial:require(base+'fh-dnd-spell-spatial.js'),FHDndSpellZones:require(base+'fh-dnd-spell-zones.js'),FHDndCreatureTraits:require(base+'fh-dnd-creature-traits.js'),FH_DND_SPELL_TEXT:ST,FH_DND_BESTIARY_TEXT:T,FH_DND_CONTENT_TEXT:require(base+'fh-dnd-content-strings.js'),FH_DND_CREATURE_TRAIT_TEXT:require(base+'fh-dnd-creature-trait-strings.js'),FHDndBestiaryUI:{viewHelpers:()=>({damageLabel:(e,t)=>e.textContent=t})},crypto:{randomUUID:()=>String(++nonce)},zoneWorld:world});
 for(const file of ['../juego/assets/fh-dnd-encounter-ui.js',base+'fh-dnd-spell-picker.js'])vm.runInContext(fs.readFileSync(require.resolve(file),'utf8'),context);
 const engine=fs.readFileSync(require.resolve(base+'fh-dnd-engine.js'),'utf8'),from=engine.indexOf('request.multiArea?'),to=engine.indexOf(':request.weaponMode?',from);
 const resolver=vm.runInContext('request=>'+engine.slice(from,to)+':null',context);
 context.FHDndEncounterUI.mount({host,document:doc,read:()=>state,write:s=>state=s,notice:n=>notices.push(n),readMinute:()=>minute,spellWorld:world,spellAttackContext:()=>{throw Error('El arma no apunta desde el lanzador');},pickSpellArea:(request,confirm)=>{close=context.FHDndSpellPicker.open({document:doc,world,read:()=>state,request,confirm,resolvePlan:resolver(request)});}});
 return {host,doc,T,ST,notices,state:()=>state,advance:()=>minute+=.1,close:()=>close?.(),find:(tag,text)=>nodes(host).find(n=>n.tag===tag&&n.textContent===text),label:(label,tag)=>nodes(host).find(n=>n.attributes['aria-label']===label&&(!tag||n.tag===tag))};
}
test('panel real: Corona se crea sin daño y dispara desde su reserva sin otro espacio',()=>{
 const random=Math.random;Math.random=()=>.5;
 try{const s=setup();s.label(s.T.components).checked=true;s.label(s.T.confirm,'input').checked=true;s.find('button',s.T.cast).onclick();a.equal(s.state().spellOrbs[0].remaining,7);a.equal(s.state().lastSpell.events.length,0);a.equal(s.doc.body.children.length,0);
  s.advance();const target=nodes(s.host).find(n=>n.tag==='select'&&n.options.some(o=>o.textContent===s.ST.chooseOrbTarget));a.ok(target);const send=s.find('button',s.ST.orbLaunch);a.equal(send.disabled,true);target.value='foe';target.onchange();a.equal(send.disabled,false);send.onclick();a.equal(s.state().spellOrbs[0].remaining,6);a.ok(s.state().lastSpell.events[0].damage>0);a.equal(s.state().player.features.capacityUses['class:slot:7'],1);
 }finally{Math.random=random;}
});
test('dos meteoritos se asignan antes del gasto; cancelar el segundo no lanza el primero',()=>{
 const random=Math.random;Math.random=()=>.5;
 try{const s=setup(),spell=s.label(s.T.spell);spell.value='class|xge-meteoritos-diminutos-de-melf';spell.onchange();s.label(s.ST.initialMeteors).value='2';s.label(s.T.components).checked=true;s.label(s.T.confirm,'input').checked=true;const before=JSON.stringify(s.state());
  s.find('button',s.T.cast).onclick();let overlay=s.doc.body.children[0];overlay.onclick({target:overlay,clientX:0,clientY:0});nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.nextImpact).onclick();a.equal(JSON.stringify(s.state()),before);s.close();a.equal(JSON.stringify(s.state()),before);
  s.find('button',s.T.cast).onclick();overlay=s.doc.body.children[0];overlay.onclick({target:overlay,clientX:0,clientY:0});nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.nextImpact).onclick();overlay.onclick({target:overlay,clientX:0,clientY:0});nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.confirm).onclick();a.deepEqual(s.notices,[s.T.spellDone]);a.equal(s.state().spellOrbs[0].remaining,4);a.equal(s.state().lastSpell.events.filter(e=>e.targetId==='foe').length,2);a.equal(s.state().player.features.capacityUses['class:slot:3'],1);
  s.advance();s.find('button',s.ST.orbLaunch).onclick();overlay=s.doc.body.children[0];overlay.onclick({target:overlay,clientX:0,clientY:0});nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.confirm).onclick();a.equal(s.state().spellOrbs[0].remaining,3);a.equal(s.state().player.features.capacityUses['class:slot:3'],1);
 }finally{Math.random=random;}
});
test('panel real: cuatro zonas, volver atrás y cancelar no consumen; confirmar lanza una vez',()=>{
 const random=Math.random;Math.random=()=>0;
 try{const s=setup(['meteor-swarm']);s.label(s.T.components).checked=true;s.label(s.T.confirm,'input').checked=true;const before=JSON.stringify(s.state());
  const selectPoint=(overlay,x)=>overlay.onclick({target:overlay,clientX:x,clientY:0});
  s.find('button',s.T.cast).onclick();let overlay=s.doc.body.children[0];
  for(const x of [1,3,5]){selectPoint(overlay,x);nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.nextImpact).onclick();a.equal(JSON.stringify(s.state()),before);}
  nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.previousImpact).onclick();a.equal(JSON.stringify(s.state()),before);s.close();a.equal(JSON.stringify(s.state()),before);
  s.find('button',s.T.cast).onclick();overlay=s.doc.body.children[0];for(const x of [1,3,5]){selectPoint(overlay,x);nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.nextImpact).onclick();}selectPoint(overlay,7);nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.confirm).onclick();
  a.deepEqual(s.notices,[s.T.spellDone]);a.equal(s.state().lastSpell.area.areas.length,4);a.equal(s.state().player.features.capacityUses['class:slot:9'],1);a.equal(s.state().lastSpell.events.filter(e=>e.targetId==='foe').length,1);
 }finally{Math.random=random;}
});
test('panel real: cubos seleccionables y caras inválidas no gastan el conjuro',()=>{
 const random=Math.random;Math.random=()=>0;
 try{const s=setup(['fire-storm']);s.label(s.ST.areaCount).value='2';s.label(s.T.components).checked=true;s.label(s.T.confirm,'input').checked=true;const before=JSON.stringify(s.state());s.find('button',s.T.cast).onclick();const overlay=s.doc.body.children[0];
  overlay.onclick({target:overlay,clientX:1,clientY:0});nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.nextImpact).onclick();overlay.onclick({target:overlay,clientX:15,clientY:0});nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.confirm).onclick();a.equal(JSON.stringify(s.state()),before);
  overlay.onclick({target:overlay,clientX:4.048,clientY:0});nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.confirm).onclick();a.equal(s.state().player.features.capacityUses['class:slot:7'],1);a.equal(s.state().lastSpell.area.areas.length,2);a.deepEqual(s.notices,[s.T.spellDone]);
 }finally{Math.random=random;}
});
