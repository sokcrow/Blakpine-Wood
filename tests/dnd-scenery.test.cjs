const test=require('node:test'),assert=require('node:assert/strict');
const W=require('../juego/rules/dnd/fh-dnd-walls.js');globalThis.FHDndWalls=W;
const S=require('../juego/rules/dnd/fh-dnd-scenery.js');
// Un THREE y un lienzo de mentira: basta para que cada dibujo corra completo.
const any=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k===Symbol.iterator?undefined:k in t?t[k]:t[k]=any(),set:(t,k,v)=>(t[k]=v,true),apply:()=>any(),construct:()=>node()});
function node(){const o={children:[],userData:{},add(...x){o.children.push(...x);},remove(){},traverse(f){f(o);for(const c of o.children)c.traverse?.(f);}};
 return new Proxy(o,{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k in t?t[k]:typeof k==='symbol'?undefined:t[k]=any(),set:(t,k,v)=>(t[k]=v,true)});}
const THREE=new Proxy({},{get:()=>function(){return node();}});
test('cada muro y cada zona se dibuja sin errores',()=>{
 globalThis.document={createElement:()=>({getContext:()=>any(),width:0,height:0})};let drawn=0;
 for(const [spell,info]of Object.entries(W.SPELLS)){
  const view=S.create(),story=node(),lit=[false,...(spell==='web'?[true]:[])];
  for(const on of lit){const w={id:'w1',spell,floor:1,...W.shape(spell,{floor:1,x:0,z:0},{level:Math.max(info.from||1,1)}),...(on?{lit:true}:{})};
   assert.doesNotThrow(()=>view.tick({THREE,story,floor:1,hero:node(),shadow:node(),user:{x:0,z:0},now:1000,scene:{walls:[w],form:null,inside:false,lift:0,down:false}}),spell);
   if(story.children.length)drawn++;}
 }
 assert.ok(drawn>=Object.keys(W.SPELLS).length-4,'dibujados: '+drawn);
});
