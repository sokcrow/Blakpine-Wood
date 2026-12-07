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
function setup(){
 const p=S.createCharacter({name:'Prueba',classId:'wizard',level:17,abilities:{str:10,dex:10,con:14,int:16,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{2:3,7:1,9:1},recovery:'long-rest',spells:['spiritual-weapon','arcane-sword','blade-of-disaster'].map(id=>({id,ability:'int',dc:17,attackBonus:9}))}});
 let state=B.initialState(p);state.actors.foe=K.instantiate('ogre');state.actors.foe.hp=state.actors.foe.maxHp=1000;state.actors.foe.mapParticipant={version:1,instanceId:'foe',relation:'hostile',position:{x:5,z:0,floor:0}};
 const doc={createElement:tag=>new Element(tag,doc),createTextNode:text=>String(text),addEventListener(){},removeEventListener(){},defaultView:{}},host=new Element('host',doc);doc.body=new Element('body',doc);
 const world={point:p=>p?{x:p.x,y:p.y||0,z:p.z}:null,playerPosition:()=>({floor:0,x:0,z:0}),canSee:()=>true,canAffect:()=>true,pick:()=>({floor:0,x:4,z:0}),previewArea(){}};
 const ST=require(base+'fh-dnd-spell-strings.js'),T=require(base+'fh-dnd-bestiary-strings.js'),notices=[];let nonce=0,minute=1,close;
 const context=vm.createContext({FHDndContent2014:D,FHDndCombat:B,FHDndBestiary:K,FHDndSpellActions:M,FHDndSpellWeapons:H,FHDndSpellProfile:require(base+'fh-dnd-spell-profile.js'),FHDndSpellSpatial:require(base+'fh-dnd-spell-spatial.js'),FHDndSpellZones:require(base+'fh-dnd-spell-zones.js'),FHDndCreatureTraits:require(base+'fh-dnd-creature-traits.js'),FH_DND_SPELL_TEXT:ST,FH_DND_BESTIARY_TEXT:T,FH_DND_CONTENT_TEXT:require(base+'fh-dnd-content-strings.js'),FH_DND_CREATURE_TRAIT_TEXT:require(base+'fh-dnd-creature-trait-strings.js'),FHDndBestiaryUI:{viewHelpers:()=>({damageLabel:(e,t)=>e.textContent=t})},crypto:{randomUUID:()=>String(++nonce)},zoneWorld:world});
 for(const file of ['../juego/assets/fh-dnd-encounter-ui.js',base+'fh-dnd-spell-picker.js'])vm.runInContext(fs.readFileSync(require.resolve(file),'utf8'),context);
 const engine=fs.readFileSync(require.resolve(base+'fh-dnd-engine.js'),'utf8'),from=engine.indexOf('resolvePlan:request.weaponMode?')+'resolvePlan:'.length,to=engine.indexOf(':request.dragonMode?',from);
 const resolver=vm.runInContext('request=>'+engine.slice(from,to)+':null',context);
 context.FHDndEncounterUI.mount({host,document:doc,read:()=>state,write:s=>state=s,notice:n=>notices.push(n),readMinute:()=>minute,spellWorld:world,spellAttackContext:()=>{throw Error('El arma no apunta desde el lanzador');},pickSpellArea:(request,confirm)=>{close=context.FHDndSpellPicker.open({document:doc,world,read:()=>state,request,confirm,resolvePlan:resolver(request)});}});
 return {host,doc,T,ST,notices,state:()=>state,advance:()=>minute+=.1,close:()=>close?.(),find:(tag,text)=>nodes(host).find(n=>n.tag===tag&&n.textContent===text),label:(label,tag)=>nodes(host).find(n=>n.attributes['aria-label']===label&&(!tag||n.tag===tag))};
}
test('panel real crea, cancela, reparte dos ataques y dirige sin otro espacio',()=>{
 const random=Math.random;Math.random=()=>.5;
 try{const s=setup(),spells=s.label(s.T.spell);spells.value='class|blade-of-disaster';spells.onchange();
  a.equal(s.label(s.T.confirm,'select').parent.hidden,true);
  s.label(s.T.components).checked=true;s.label(s.T.confirm,'input').checked=true;
  const before=JSON.stringify(s.state());s.find('button',s.T.cast).onclick();let overlay=s.doc.body.children[0];a.ok(overlay);s.close();a.equal(JSON.stringify(s.state()),before);
  s.find('button',s.T.cast).onclick();overlay=s.doc.body.children[0];overlay.onclick({target:overlay,clientX:0,clientY:0});let choices=nodes(overlay).filter(n=>n.tag==='select');a.equal(choices.length,2);choices.forEach(n=>n.value='foe');nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.confirm).onclick();
  a.deepEqual(s.notices,[s.T.spellDone]);a.equal(s.state().lastSpell.events.length,2);a.equal(s.state().player.features.capacityUses['class:slot:9'],1);a.equal(s.state().spellWeapons.length,1);
  s.advance();const direct=nodes(s.host).find(n=>n.tag==='button'&&n.textContent.startsWith(s.ST.weaponDirect));a.ok(direct);direct.onclick();overlay=s.doc.body.children[0];overlay.onclick({target:overlay,clientX:0,clientY:0});choices=nodes(overlay).filter(n=>n.tag==='select');choices[0].value='foe';nodes(overlay).find(n=>n.tag==='button'&&n.textContent===s.ST.confirm).onclick();
  a.equal(s.state().lastSpell.followup,true);a.equal(s.state().lastSpell.events.length,1);a.equal(s.state().player.features.capacityUses['class:slot:9'],1);
 }finally{Math.random=random;}
});
test('editor y creador cargan la dependencia persistente antes de validar partidas',()=>{
 for(const file of ['../index.html','../juego/character-creator.html']){const html=fs.readFileSync(require.resolve(file),'utf8'),scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1].split('?')[0]),weapons=scripts.findIndex(s=>s.endsWith('/fh-dnd-spell-weapons.js')),profile=scripts.findIndex(s=>s.endsWith('/fh-dnd-spell-profile.js')),combat=scripts.findIndex(s=>s.endsWith('/fh-dnd-combat.js'));a.ok(weapons>profile&&weapons<combat,file);a.equal(scripts.filter(s=>s.endsWith('/fh-dnd-spell-weapons.js')).length,1);}
});
