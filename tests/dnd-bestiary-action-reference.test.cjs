'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const content=require('../juego/rules/dnd/fh-dnd-content-2014.js'),ref=require('../juego/rules/dnd/fh-dnd-bestiary-action-strings.js');
function action(creature,name){
 const a=content.monsters[creature].actions.find(a=>a.originalName===name);
 return ref[creature].actions[a.id];
}
test('Cada acción del catálogo tiene su regla del SRD 5.1 en español',()=>{
 let count=0;
 for(const [id,creature] of Object.entries(content.monsters))for(const a of creature.actions){
  const [title,text,page]=ref[id].actions[a.id];
  assert.ok(title.length>0&&text.length>5&&page>=282&&page<=437,id+': '+a.originalName);
  assert.doesNotMatch(text,/Prohibida la reventa|Documento de referencia del sistema/);
  if(a.dc)assert.ok(text.includes('CD '+a.dc.dc_value),id+': '+a.originalName+' · CD');
  for(const d of a.damage.filter(d=>d.dice.includes('d'))){
   const dice=s=>s.replaceAll(/\s+/g,'').replaceAll('−','-');
   assert.ok(dice(text).includes(dice(d.dice)),id+': '+a.originalName+' · '+d.dice);
  }
  ++count;
 }
 assert.equal(count,841);
});
test('Rugido explica sus tres usos; otras acciones conservan condiciones y duración',()=>{
 const [title,roar,page]=action('androsphinx','Roar');
 assert.match(title,/3\/día/);assert.equal(page,336);
 assert.match(roar,/Primer rugido[^\n]*CD 18[^\n]*asustad[^\n]*1 minuto/);
 assert.match(roar,/Segundo rugido[^\n]*ensordecid[^\n]*paralizad/);
 assert.match(roar,/Tercer rugido[^\n]*Constitución con CD 18[^\n]*8d10[^\n]*derribad/);
 assert.match(action('adult-red-dragon','Frightful Presence')[1],/CD 19[^\n]*asustad[^\n]*24 horas/);
 assert.match(action('giant-spider','Web')[1],/queda apresado[^\n]*Fuerza con CD 12/);
 assert.match(action('cockatrice','Bite')[1],/CD 11[^\n]*petrificada durante 24 horas/);
 assert.ok(ref.androsphinx.legendary.some(([name])=>name.includes('Lanzar conjuro')));
});
