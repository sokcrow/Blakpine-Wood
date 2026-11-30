'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),R=require('../juego/rules/dnd/fh-dnd-d20-renderer.js');
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),dist=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
test('sólido D20 cerrado: 12 vértices, 20 triángulos, 30 aristas y caras opuestas suman 21',()=>{
 assert.equal(R.vertices.length,12);assert.equal(R.faces.length,20);const edges=new Map();
 for(const f of R.faces){assert.ok(dot(f.normal,f.center)>0);for(let i=0;i<3;i++){const edge=[f.ids[i],f.ids[(i+1)%3]].sort((a,b)=>a-b).join(':');edges.set(edge,(edges.get(edge)||0)+1);}
  const lengths=f.ids.map((id,i)=>dist(R.vertices[id],R.vertices[f.ids[(i+1)%3]]));assert.ok(Math.max(...lengths)-Math.min(...lengths)<1e-8);
  assert.equal(R.faces.find(g=>dot(f.normal,g.normal)<-.999999).number+f.number,21);
 }assert.equal(edges.size,30);assert.ok([...edges.values()].every(n=>n===2));assert.equal(new Set(R.faces.map(f=>f.number)).size,20);
});
test('cualquier resultado 1–20 queda de frente, centrado y sin deformar el sólido',()=>{
 for(let number=1;number<=20;number++){
  const matrix=R.orientation(number),face=R.faces.find(f=>f.number===number),normal=R.apply(face.normal,matrix);
  assert.ok(Math.abs(normal[0])+Math.abs(normal[1])+Math.abs(normal[2]-1)<1e-8);
  const visible=R.scene({number,size:160}),front=visible.at(-1);assert.equal(front.number,number);assert.ok(Math.abs(front.center[0]-80)+Math.abs(front.center[1]-80)<1e-8);
  for(let i=0;i<12;i++)assert.ok(Math.abs(dist(R.apply(R.vertices[i],matrix),R.apply(R.vertices[(i+1)%12],matrix))-dist(R.vertices[i],R.vertices[(i+1)%12]))<1e-8);
 }assert.throws(()=>R.orientation(21));
});
test('rotación tiene profundidad y proyección variable; no necesita azar',()=>{
 const a=R.scene({rolling:true,elapsed:0}),b=R.scene({rolling:true,elapsed:300});assert.notDeepEqual(a.map(f=>f.points),b.map(f=>f.points));
 assert.ok(a.length>1&&a.length<20);assert.ok(Math.max(...a.map(f=>f.depth))-Math.min(...a.map(f=>f.depth))>.1);
 assert.ok(a.flatMap(f=>f.points.flat()).every(Number.isFinite));
});
test('Canvas se crea una vez, dibuja facetas y respeta la cara obtenida',()=>{
 const labels=[],attrs={},ctx=new Proxy({fillText:n=>labels.push(n)},{get:(target,k)=>target[k]||(()=>{})}),canvas={style:{},getContext:()=>ctx,setAttribute:(k,v)=>attrs[k]=v},host={textContent:'D20',append(node){this.child=node;}};
 const renderer=R.create({document:{createElement:()=>canvas},host,pixelRatio:4});assert.equal(canvas.width,320);assert.equal(host.child,canvas);
 renderer.draw({rolling:true,elapsed:300});assert.equal(attrs['data-phase'],'rolling');renderer.draw({number:13,success:true});assert.equal(attrs['data-face'],'13');assert.ok(labels.includes('13'));
 assert.equal(R.create({document:{createElement:()=>({})},host}),null);
});
