const test=require('node:test'),assert=require('node:assert/strict');
const D='../juego/mundo/',F=require(D+'fh-mundo-forma.js'),M=require(D+'fh-mundo-paso.js'),L=require(D+'fh-mundo-lugar.js'),C=require(D+'fh-mundo-campo.js');
const FLAT={ground:()=>({y:0,n:[0,1,0]})},STRONG={str:16,dex:12,prof:3,athletics:1};
const place=L.place(C),S=place.space;
function world(...solids){const s=F.space(FLAT);s.add(solids);return s;}
function walk(space,who,at,path,{act=null,run=false,crouch=false,roll=()=>10,time=12,every=()=>{}}={}){
 const said=[],modes=[],w=M.walker(space,M.traits(who),{at:[at[0],at[2]??space.floorAt(at[0],at[1],50).y,at[1]].map(Number),roll,tell:e=>said.push(e)});let i=0,last='';
 for(let t=0;t<time&&i<path.length;t+=1/60){const [x,z,near=.4]=path[i],dx=x-w.pos[0],dz=z-w.pos[2],d=Math.hypot(dx,dz);if(d<near&&w.mode==='ground'){i++;continue;}
  w.step(1/60,{x:dx/(d||1),z:dz/(d||1),run,crouch,act:act?act(t,w,d):false});if(w.mode!==last)modes.push(last=w.script&&w.mode==='script'?w.script.kind:w.mode);last=w.mode;every(w,t);}
 return {w,said,modes,done:i===path.length,has:k=>said.some(e=>e.kind===k)};
}
const tap=(from,to=from+.1)=>t=>t>from&&t<to;

test('saltos de D&D: distancia por Fuerza, y la mitad sin carrera',()=>{
 const t=M.traits({str:16});assert.ok(Math.abs(t.leap-16*.3048)<.02);assert.ok(Math.abs(t.high-6*.3048)<.02);assert.ok(Math.abs(t.leapStill-t.leap/2)<.01);assert.ok(Math.abs(t.highStill-t.high/2)<.01);
 assert.ok(M.traits({str:8}).leap<t.leap);
});
test('una caja se pisa, detiene y se ve igual que se toca',()=>{
 const s=world(F.box(0,0,4,2,1,2));assert.equal(s.floorAt(0,4,9).y,1);assert.equal(s.floorAt(0,9,9).y,0);const v=s.ray([0,.5,0],[0,0,1],9);assert.ok(Math.abs(v.t-3)<1e-6);assert.ok(v.n[2]<-.9);assert.equal(s.ray([0,1.5,0],[0,0,1],9),null);
});
test('pasa sola una barda baja y sigue del otro lado',()=>{const r=walk(world(F.box(0,0,3,6,.8,.3)),STRONG,[0,0],[[0,6]]);assert.ok(r.done);assert.ok(r.modes.includes('pasar'));assert.ok(Math.abs(r.w.pos[1])<.05);});
test('una barda delgada con remate angosto también se pasa',()=>{const r=walk(S,STRONG,[-8.5,6],[[-3,8.4]]);assert.ok(r.done);assert.ok(r.modes.includes('pasar'));});
test('se agacha solo bajo un techo bajo y se levanta al salir',()=>{
 let low=0;const r=walk(world(F.box(0,1.2,4,3,.4,4)),STRONG,[0,0],[[0,9]],{every:w=>{if(w.pos[2]>3.2&&w.pos[2]<4.8)low=Math.max(low,w.crouch);}});
 assert.ok(r.done);assert.ok(low>.7,'agachado '+low);assert.ok(r.w.crouch<.1);
});
test('sin espacio ni agachado, no se mete',()=>{const r=walk(world(F.box(0,.5,4,3,.6,4),F.box(0,1.1,4,3,3,4)),STRONG,[0,0],[[0,9]],{time:4});assert.ok(!r.done);assert.ok(r.w.pos[2]<2.3);});
test('un muro alto se alcanza saltando si la Fuerza da, y si no, no',()=>{
 const s=()=>world(F.box(0,0,5,6,2.5,4)),act=(t,w,d)=>d<2.8;
 const a=walk(s(),STRONG,[0,0],[[0,5]],{act});assert.ok(a.done);assert.ok(a.has('colgado'));assert.ok(Math.abs(a.w.pos[1]-2.5)<.05);
 const b=walk(s(),{str:6,dex:8,height:1},[0,0],[[0,5]],{act,time:6});assert.ok(!b.done);assert.ok(b.w.pos[1]<1);
});
test('escalar: lo fácil sube sin tirada, lo difícil tira Atletismo una vez',()=>{
 const s=grip=>world(F.box(0,0,5,6,5,4,0,{grip})),act=(t,w,d)=>w.mode==='ground'&&w.pos[1]<1&&d<2.4&&(t*3%1)<.3;
 const a=walk(s('hiedra'),STRONG,[0,0],[[0,5]],{act,time:20});assert.ok(a.done);assert.ok(!a.has('tirada'));
 const b=walk(s('liso'),STRONG,[0,0],[[0,5]],{act,roll:()=>20,time:20});assert.ok(b.done);assert.equal(b.said.filter(e=>e.kind==='tirada').length,1);
 const c=walk(s('liso'),STRONG,[0,0],[[0,5]],{act,roll:()=>2,time:6});assert.ok(!c.done);assert.ok(c.said.find(e=>e.kind==='tirada'&&!e.ok));
});
test('una base de piedra sin agarre no engaña: arriba hay que tener de dónde asirse',()=>{
 const s=world(F.box(0,0,5,6,.7,4,0,{grip:'muro'}),F.box(0,.7,5,6,5,3.9));const r=walk(s,STRONG,[0,0],[[0,5]],{act:t=>t>1&&(t*2%1)<.5,time:6});assert.ok(!r.has('escala'));
});
test('caer de alto cuenta los dados de caída',()=>{const r=walk(world(F.box(0,0,0,3,7,3)),STRONG,[0,0,7],[[0,5]]);const f=r.said.find(e=>e.kind==='caida');assert.ok(f);assert.equal(f.dice??f.n??2,2);});
test('sobre una viga camina en equilibrio y llega',()=>{let b=0;const r=walk(S,STRONG,[-22,11.4],[[-21.4,18.8]],{every:w=>{if(w.balance)b++;}});assert.ok(r.done);assert.ok(r.w.pos[1]>0);assert.ok(b>30);});
test('se sale de la zanja sin ayuda de la viga',()=>{const r=walk(S,STRONG,[-18,11],[[-18,19]]);assert.ok(r.done);});
test('la casa se sube por fuera y por dentro',()=>{
 for(const kind of ['escalera','hiedra']){const g=[...S.all].filter(q=>q.grip===kind);assert.ok(g.length,kind);}
 const h=place.houses[0],q=(a,b)=>{const [u,v]=F.turned(a,b,h.yaw);return [h.center[0]+u,h.center[1]+v];};
 const r=walk(S,STRONG,[14.2,-10.2],[[14.4,-13.2],q(3.2,-1),q(3.15,-2.45),q(-1,-2.45),q(-1,0)],{time:20});assert.ok(r.done);assert.ok(r.w.pos[1]>2.6);assert.equal(place.within(r.w.pos[0],r.w.pos[2],r.w.pos[1]+.5),h);
});
test('nadie se sale del mundo ni queda enterrado',()=>{
 const r=walk(S,{...STRONG,bound:place.bound},[40,0],[[200,0]],{time:12});assert.ok(r.w.pos[0]<=place.bound+1e-6);
 const w=M.walker(S,M.traits(STRONG),{at:[-4,0,31]});w.step(1/60,{});assert.ok(w.pos[1]>=place.land.ground(-4,31).y-.03);
});
test('sigilo: cubierto y agachado hay ventaja; a la vista no',()=>{
 const s=world(F.box(0,0,3,4,1,.4)),me=(crouch,at=[0,0,2])=>({pos:at,crouch,height:1.75}),eye=[[0,1.6,9]];
 assert.ok(M.hiding(s,me(1),eye).advantage);assert.ok(!M.hiding(s,me(0),eye).advantage);assert.ok(!M.hiding(s,me(1,[5,0,2]),eye).advantage);assert.ok(M.hiding(s,me(1,[5,0,2]),eye,{grass:1.1}).advantage);
});
test('cada zona del campo tiene letrero en suelo firme y todo cae dentro del mapa',()=>{
 assert.ok(place.signs.length>=12);for(const [name,x,z,to] of place.signs){assert.equal(to.length,2,name);assert.ok(Math.hypot(x,z)<place.bound*1.4,name);const y=S.floorAt(x,z,50).y;assert.ok(S.roomAbove(x,y+.03,z)>1.9,name+' sin espacio');}
});
test('los cuerpos y números del héroe llegan al campo desde la pantalla de inicio',()=>{
 const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../juego/assets/fh-play-hub.js'),'utf8');assert.match(src,/lumen\.campo\.heroe/);assert.match(src,/juego\/mundo\/index\.html/);
 const fn=new Function(src.slice(src.indexOf('function fieldHero'),src.indexOf('function start(recipe'))+';return fieldHero;')();
 const h=fn({name:'Nadia',sheet:{classId:'rogue',level:5,abilities:{str:9,dex:17},skillProficiencies:['stealth','acrobatics'],expertise:['stealth'],speedFt:25,attacks:[{id:'dagger'}],activeAttackId:'dagger',features:{creation:{input:{speciesId:'halfling',armorId:'leather'}}}}});
 assert.deepEqual([h.classId,h.speciesId,h.armorId,h.weaponId,h.str,h.dex,h.prof,h.stealth,h.acrobatics,h.athletics,h.speed],['rogue','halfling','leather','dagger',9,17,3,2,1,0,25]);
});
const E=require(D+'fh-mundo-efectos.js');
function stage(space=S){
 const lienzo=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:(t,k,v)=>{t[k]=v;return true;}}),doc={createElement:()=>({getContext:()=>lienzo})};
 class A{constructor(a,n){this.array=a;this.itemSize=n;}setUsage(){}}class G{constructor(){this.attributes={};}setAttribute(k,v){this.attributes[k]=v;}setIndex(){}setDrawRange(a,b){this.range=b;}dispose(){}}class M2{constructor(o){Object.assign(this,o);}dispose(){}}
 const T={BufferAttribute:A,BufferGeometry:G,CanvasTexture:M2,ShaderMaterial:M2,MeshBasicMaterial:M2,Mesh:class{constructor(g){this.geometry=g;}}},scene={add(o){this.o=o;},remove(){}};
 return {fx:E.create({THREE:T,scene,space,doc}),scene,camera:{matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,2,-6,1]}}};
}
test('cada conjuro de la lista vive, avisa cuándo pega y termina solo',()=>{
 for(const s of E.SPELLS){const {fx,scene,camera}=stage();let hits=[],peak=0;fx.cast(s,{from:[19.6,1.3,-8.2],to:s.shape==='curar'?[19.6,.9,-8.2]:[22.6,1.15,-9.6],foot:[19.6,0,-8.2],facing:[1,0,0],hit:(p,r)=>hits.push([p,r])});
  for(let t=0;t<9;t+=1/30){fx.step(1/30,camera);peak=Math.max(peak,fx.used);const P=scene.o.geometry.attributes.position.array;for(let i=0;i<fx.used*12;i+=97)assert.ok(Number.isFinite(P[i]),s.id);}
  assert.ok(peak>5,s.id+' no se ve');assert.ok(peak<1100,s.id+' de más '+peak);assert.equal(fx.busy,0,s.id+' no termina');assert.equal(hits.length,s.count||1,s.id);}
});
test('un muro detiene el conjuro',()=>{
 const {fx,camera}=stage(world(F.box(3,0,0,.4,3,4)));let p=null;fx.cast(E.SPELLS.find(s=>s.id==='bola'),{from:[0,1.3,0],to:[9,1.3,0],foot:[0,0,0],hit:q=>{p=q;}});for(let t=0;t<2&&!p;t+=1/30)fx.step(1/30,camera);assert.ok(p&&p[0]<2.9&&p[0]>2.5);
});
test('del manual a la forma del efecto',()=>{
 const P=o=>{const p=E.plan(o);return p.tone+' '+p.shape;};assert.equal(P({damage:'fire',area:'sphere'}),'fuego bola');assert.equal(P({damage:'cold',area:'cone',size:60}),'frio cono');assert.equal(P({damage:'lightning',area:'line',size:100}),'rayo linea');assert.equal(P({damage:'thunder',area:'cube',self:true}),'trueno onda');assert.equal(P({heal:true}),'curar curar');assert.equal(P({damage:'fire',attack:true}),'fuego rayo');for(const d in E.DAMAGE)assert.ok(E.TONES[E.plan({damage:d}).tone]);
});
