'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const base='../juego/rules/dnd/';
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
 const S=require(base+'fh-dnd-sheet.js'),B=require(base+'fh-dnd-combat.js'),D=require(base+'fh-dnd-spell-scaling-data.js'),M=require(base+'fh-dnd-spell-actions.js');
 const ids=['magic-weapon','elemental-weapon','shillelagh','magic-stone','flame-blade','xge-hoja-sombria','xge-flechas-llameantes','enlarge-reduce'];
 const original=S.createCharacter({name:'Prueba',classId:'wizard',level:17,abilities:{str:10,dex:14,con:14,int:18,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'quarterstaff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5},{id:'longbow',name:'Arco',ability:'dex',proficient:true,damageDie:8,damageCount:1,damageType:'piercing',rangeFt:150,ranged:true,twoHanded:true}],inventory:{version:1,items:[{id:'quarterstaff',quantity:1,sources:['dm']},{id:'longbow',quantity:1,sources:['dm']},{id:'arrow',quantity:20,sources:['dm']}],coins:{cp:0,sp:0,ep:0,gp:0,pp:0}},spellcasting:{slots:{2:3,3:3,4:3,5:2,6:1,7:1,8:1,9:1},recovery:'long-rest',spells:ids.map(id=>({id,ability:'int',dc:18,attackBonus:10}))}});
 let state=B.initialState(original),nonce=0;const notices=[],T=require(base+'fh-dnd-bestiary-strings.js'),ST=require(base+'fh-dnd-spell-strings.js'),doc={createElement:tag=>new Element(tag,doc),createTextNode:text=>String(text),addEventListener(){},removeEventListener(){},defaultView:{}},host=new Element('host',doc);doc.body=new Element('body',doc);
 const context=vm.createContext({FHDndContent2014:D,FHDndCombat:B,FHDndSheet:S,FHDndBestiary:require(base+'fh-dnd-bestiary.js'),FHDndSpellActions:M,FHDndWeaponSpells:require(base+'fh-dnd-weapon-spells.js'),FHDndSpellProfile:require(base+'fh-dnd-spell-profile.js'),FHDndCreatureTraits:require(base+'fh-dnd-creature-traits.js'),FH_DND_SPELL_TEXT:ST,FH_DND_BESTIARY_TEXT:T,FH_DND_CONTENT_TEXT:require(base+'fh-dnd-content-strings.js'),FH_DND_CREATURE_TRAIT_TEXT:require(base+'fh-dnd-creature-trait-strings.js'),FHDndBestiaryUI:{viewHelpers:()=>({damageLabel:(e,t)=>e.textContent=t})},crypto:{randomUUID:()=>String(++nonce)}});
 vm.runInContext(fs.readFileSync(require.resolve('../juego/assets/fh-dnd-encounter-ui.js'),'utf8'),context);context.FHDndEncounterUI.mount({host,document:doc,read:()=>state,write:s=>state=s,notice:n=>notices.push(n),readMinute:()=>1});
 const label=(text,tag)=>nodes(host).find(n=>n.attributes['aria-label']===text&&(!tag||n.tag===tag)),button=text=>nodes(host).find(n=>n.tag==='button'&&n.textContent===text);
 return {state:()=>state,host,notices,T,ST,label,button,select:id=>{const n=label(T.spell);n.value='class|'+id;n.onchange();},ready:()=>{label(T.components).checked=true;label(T.confirm,'input').checked=true;},cast:()=>button(T.cast).onclick()};
}
test('los ocho conjuros se lanzan desde los controles reales; elección, reserva y consentimiento',()=>{
 for(const id of ['magic-weapon','elemental-weapon','shillelagh','magic-stone','flame-blade','xge-hoja-sombria','xge-flechas-llameantes','enlarge-reduce']){
  const s=setup();s.select(id);const selects=nodes(s.host).filter(n=>n.tag==='select');
  if(id==='elemental-weapon'||id==='enlarge-reduce'){const choice=selects.find(n=>n.options.some(o=>o.value===(id==='elemental-weapon'?'fire':'enlarge')));choice.value=id==='elemental-weapon'?'fire':'enlarge';}
  if(id==='enlarge-reduce')s.label(s.ST.willing).checked=true;
  s.ready();a.ok(s.button(s.T.cast)&&!s.button(s.T.cast).disabled,id);s.cast();a.equal(s.state().lastSpell?.spellId,id,JSON.stringify(s.notices));a.equal(s.state().lastSpell.manual,false);a.ok(require(base+'fh-dnd-combat.js').validState(s.state()));
 }
});
test('editar la reserva no gasta nada; dos piedras persisten y el panel muestra su saldo',()=>{const s=setup();s.select('magic-stone');const before=JSON.stringify(s.state());s.label(s.ST.ammoCount).value='2';a.equal(JSON.stringify(s.state()),before);s.ready();s.cast();a.equal(s.state().player.warlockEffects['magic-stone'].charges,2);a.match(s.host.textContent,/Unidades restantes: 2/);});
test('el panel muestra umbrales de daño y limita las armas a las compatibles',()=>{const s=setup();s.select('elemental-weapon');a.match(s.host.textContent,/Ataque: \+1/);a.match(s.host.textContent,/Daño por ataque: 1 – 4/);s.select('shillelagh');a.deepEqual(s.label(s.ST.enchantedWeapon).options.map(o=>o.value),['quarterstaff']);s.select('xge-flechas-llameantes');a.deepEqual(s.label(s.ST.enchantedWeapon).options.map(o=>o.value),['longbow']);});
test('todos los puntos de entrada cargan el módulo una sola vez después de brazos y perfil',()=>{for(const file of ['../index.html','../juego/character-creator.html']){const html=fs.readFileSync(require.resolve(file),'utf8'),scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1].split('?')[0]),i=scripts.findIndex(s=>s.endsWith('/fh-dnd-weapon-spells.js'));a.ok(i>scripts.findIndex(s=>s.endsWith('/fh-dnd-arms.js')));a.ok(i>scripts.findIndex(s=>s.endsWith('/fh-dnd-spell-profile.js')));a.ok(i<scripts.findIndex(s=>s.endsWith('/fh-dnd-combat.js')));a.equal(scripts.filter(s=>s.endsWith('/fh-dnd-weapon-spells.js')).length,1);}});
