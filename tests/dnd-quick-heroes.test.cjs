'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const dir='../juego/rules/dnd/',Q=require(dir+'fh-dnd-quick-heroes.js'),S=require(dir+'fh-dnd-sheet.js'),R=require(dir+'fh-dnd-rules.js'),T=require(dir+'fh-dnd-rules-strings.js');
test('hay un héroe rápido para cada una de las 13 clases',()=>assert.deepEqual([...Q.classes].sort(),Object.keys(R.classes).sort()));
test('cada héroe crea una ficha válida en los 20 niveles',()=>{
 const bad=[];
 for(const id of Q.classes)for(let level=1;level<=20;level++){
  try{const p=Q.create(id,{level,text:T});assert.ok(S.valid(p));assert.equal(p.level,level);}
  catch(e){bad.push(id+' '+level+': '+e.message);}
 }
 assert.deepEqual(bad,[]);
});
test('el héroe usa sus preferencias: atributo principal alto, arma y conjuros esperados',()=>{
 const f=Q.create('fighter',{text:T});assert.equal(f.activeAttackId,'longsword');assert.equal(f.abilities.str,17);assert.ok(f.armorClass>=18);
 const w=Q.create('wizard',{level:5,text:T}),ids=w.spellcasting.spells.map(s=>s.id);
 assert.ok(ids.includes('fire-bolt')&&ids.includes('magic-missile')&&ids.includes('fireball'));
 assert.equal(Q.create('barbarian',{text:T}).activeAttackId,'greataxe');
 assert.equal(Q.create('ranger',{text:T}).activeAttackId,'longbow');
});
test('se puede poner otro nombre y no se comparte estado entre fichas',()=>{
 const a=Q.create('rogue',{name:'  Oto  ',text:T}),b=Q.create('rogue',{text:T});
 assert.equal(a.name,'Oto');a.inventory.items.length=0;assert.ok(b.inventory.items.length>0);
});
