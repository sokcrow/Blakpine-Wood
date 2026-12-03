'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../juego/rules/dnd/fh-dnd-ciphers'),S=require('../juego/rules/dnd/fh-dnd-sheet');
const actor=()=>{const p=S.createPilot();p.abilities.int=17;p.level=5;p.features.feats=[{id:'linguist'}];return p;};
test('Lingüista crea un cifrado con puntuación INT + competencia, no modificador, y solo con la dote',()=>{
 const p=actor(),c=C.compose(p,'Mañana hay señal 2.',()=>.3);
 assert.equal(c.dc,20);assert.notEqual(c.ciphertext,c.original.toUpperCase());
 assert.equal(c.original,'Mañana hay señal 2.');
 assert.throws(()=>C.compose(S.createPilot(),'Mensaje',()=>.3),/DND_CIPHER_INVALID/);
 assert.throws(()=>C.compose(p,'x'.repeat(401),()=>.3),/DND_CIPHER_INVALID/);
});
test('prueba de Inteligencia sin competencia, el empate sirve y un fallo no devuelve el original',()=>{
 const c=C.compose(actor(),'Mañana hay señal.',()=>.3);
 const fail=C.solve(c,{method:'check',intelligence:8,random:()=>.999});
 assert.deepEqual(fail,{success:false,die:20,total:19}); // 20 no es éxito automático.
 assert.deepEqual(C.solve(c,{method:'check',intelligence:16,random:()=>.8}),{success:true,die:17,total:20,original:c.original});
 assert.equal(C.solve(c,{method:'taught',random:()=>assert.fail()}).original,c.original);
 assert.equal(C.solve(c,{method:'magic',random:()=>assert.fail()}).original,c.original);
 assert.throws(()=>C.solve(c,{method:'check',intelligence:0}),/DND_CIPHER_INVALID/);
});
test('registro local separa autores y nunca guarda el texto en la ficha de juego',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},p=actor();
 const c=C.compose(p,'Mañana hay señal.',()=>.3);
 C.vault(storage,'uno').append(c);assert.equal(C.vault(storage,'uno').list().length,1);
 assert.deepEqual(C.vault(storage,'otro').list(),[]);assert.doesNotMatch(JSON.stringify(p),/Mañana/);
 C.vault(storage,'uno').remove(0);assert.deepEqual(C.vault(storage,'uno').list(),[]);
});
