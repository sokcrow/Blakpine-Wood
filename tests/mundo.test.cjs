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
test('caer de alto cuenta los dados de caída',()=>{const r=walk(world(F.box(0,0,0,3,7,3)),STRONG,[0,0,7],[[0,5]],{act:tap(.1)});const f=r.said.find(e=>e.kind==='caida');assert.ok(f);assert.equal(f.dice??f.n??2,2);});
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
 const h=fn({name:'Nadia',sheet:{classId:'rogue',level:5,abilities:{str:9,dex:17},skillProficiencies:['stealth','acrobatics'],expertise:['stealth'],speedFt:25,attacks:[{id:'dagger'}],activeAttackId:'dagger',features:{race:{climbFt:35},creation:{input:{speciesId:'halfling',armorId:'leather'}}}}});assert.equal(h.climb,35);assert.equal(h.tools,1);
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

// ---- escaleras, puertas y ventanas
const B=require(D+'fh-mundo-cuerpo.js'),P=require(D+'fh-mundo-puerta.js');
const at=(w,x,z)=>Math.hypot(w.pos[0]-x,w.pos[2]-z);
function tower(h=3){return world(F.box(0,0,3,3,h,3),...L.things.ladder({x:0,z:1.42,h}));}
const hold=(w,n,input,every)=>{for(let i=0;i<n;i++){w.step(1/60,typeof input==='function'?input(i,w):input);every?.(w,i);}return w;};
test('escalera: es un riel, a los lados no se mueve y al soltar descansa en un peldaño',()=>{
 const w=M.walker(tower(),M.traits(STRONG),{at:[.1,0,.5]});hold(w,60,{z:1});assert.equal(w.mode,'ladder');const y=w.pos[1];
 hold(w,60,{x:1});assert.equal(w.mode,'ladder');assert.ok(Math.abs(w.pos[0])<.02,'se movió de lado '+w.pos[0]);assert.ok(Math.abs(w.pos[1]-y)<.2);const rest=w.pos[1];hold(w,30,{x:-1});assert.ok(Math.abs(w.pos[1]-rest)<.005);
 hold(w,240,{z:1});assert.equal(w.mode,'ground');assert.ok(Math.abs(w.pos[1]-3)<.05);
});
test('escalera: de arriba se baja caminando hacia ella, sin caer, y corriendo se desliza',()=>{
 const fall=[],w=M.walker(tower(),M.traits(STRONG),{at:[0,3,3],tell:e=>fall.push(e.kind)}),modes=new Set();hold(w,200,{z:-1,v:1},v=>modes.add(v.mode));assert.ok(!modes.has('air'),[...modes]);assert.equal(w.mode,'ladder');assert.ok(w.pos[1]>2,'se quedó arriba hasta soltar el control');
 hold(w,2,{});const time=run=>{const q=M.walker(tower(),M.traits(STRONG),{at:[0,3,3]});hold(q,150,{z:-1,v:1});hold(q,2,{});let n=0;while(q.mode==='ladder'&&n++<600)q.step(1/60,{z:-1,v:-1,run});return n;};assert.ok(time(true)<time(false)*.5);assert.ok(!fall.includes('caida'));
});
test('la hoja decide el ritmo: más Fuerza, Destreza o Atletismo escala más rápido; una pared peor, más lento',()=>{
 const p=(o,g='roca')=>M.traits(o).pace(M.GRIPS[g]);assert.ok(p({str:18})>p({str:10}));assert.ok(p({str:10,athletics:1,prof:4})>p({str:10}));assert.ok(p({str:10,dex:18},'escalera')>p({str:10},'escalera'));assert.ok(p({str:10},'escalera')>p({str:10},'roca')&&p({str:10},'roca')>p({str:10},'liso'));
 assert.ok(p({str:10,speed:40})>p({str:10,speed:30}));assert.equal(M.inFeet(p({str:6,climb:30},'liso')),30);
 const secs=who=>{const w=M.walker(tower(),M.traits(who),{at:[0,0,.6]});let n=0;while(w.pos[1]<2.9&&n++<2000){w.step(1/60,{z:1});if(w.mode!=='ladder')n--;}return n/60;};const fast=secs({str:20,dex:14,prof:4,athletics:1}),slow=secs({str:8,dex:8});assert.ok(fast<slow*.75,fast+' contra '+slow);
});
const shut=(o={})=>{const s=world(F.box(-2,0,3,2.9,3,.24),F.box(2,0,3,2.9,3,.24));s.doors.push(P.create(s,{hinge:[-.54,3],dir:[1,0],w:1.08,...o}));return s;};
test('puerta: empujarla la abre de los dos lados, alejándose de quien pasa, y se puede cerrar',()=>{
 for(const k of [1,-1]){const s=shut(),d=s.doors[0];assert.ok(s.ray([0,1.5,0],[0,0,1],9),'cerrada tapa la vista');const w=M.walker(s,M.traits(STRONG),{at:[0,0,3-k*2],yaw:k>0?0:Math.PI}),modes=[];hold(w,170,{z:k},v=>modes.push(v.mode));
  assert.ok(modes.includes('door'));assert.ok(d.open);assert.ok((w.pos[2]-3)*k>1,'pasó');const tip=d.handle(1);assert.ok((tip[2]-3)*k>.5,'se abrió hacia el otro lado');
  for(let i=0;i<120&&w.offer?.act!=='Cerrar';i++)w.step(1/60,{z:-k});w.yaw+=Math.PI;w.step(1/60,{});assert.equal(w.offer.act,'Cerrar',`a ${(w.pos[2]-3)*k}`);assert.ok((w.pos[2]-3)*k>.8,'se ofrece antes de volver a cruzarla');hold(w,90,i=>({act:i<3}));assert.ok(!d.open);assert.equal(w.mode,'ground');assert.ok((w.pos[2]-3)*k>.3);}
});
test('puerta con llave: no cede al empujar; forzarla tira contra su CD y el pícaro usa sus herramientas',()=>{
 let d=2;const s=shut({lock:15}),said=[],w=M.walker(s,M.traits({str:10}),{at:[0,0,1.6],roll:()=>d,tell:e=>said.push(e)});hold(w,120,{z:1});assert.ok(!s.doors[0].open);assert.equal(w.offer.act,'Forzar');
 hold(w,140,i=>({act:i<3}));assert.ok(!s.doors[0].open);assert.equal(said.filter(e=>e.kind==='tirada').length,1);d=19;hold(w,100,i=>({act:i<3}));assert.ok(s.doors[0].open);
 const q=M.walker(shut({lock:15}),M.traits({str:8,dex:18,prof:3,tools:1}),{at:[0,0,2],roll:()=>1,tell:e=>said.push(e)});hold(q,2,{});assert.equal(q.offer.act,'Abrir cerradura');assert.equal(q.offer.mod,7);
 hold(q,60,i=>({act:i<3}));assert.equal(said.filter(e=>e.kind==='tirada').at(-1).skill,'Herramientas de ladrón');assert.equal(said.filter(e=>e.kind==='tirada').at(-1).ok,false);
});
test('una puerta no atraviesa a quien está en medio',()=>{const s=shut(),d=s.doors[0],w=M.walker(s,M.traits(STRONG),{at:[0,0,1.8]}),other={pos:[.1,0,3.6],height:1.7};s.bodies=()=>[w,other];hold(w,200,{z:1});assert.ok(Math.abs(d.angle)<.9);assert.equal(d.busy,w.mode==='door'?w:null);});
const hole=(floor=0)=>{const s=world(F.box(0,0,3,6,floor+.95,.24),F.box(0,floor+2.05,3,6,1.5,.24),F.box(-1.75,floor+.95,3,2.5,1.1,.24),F.box(1.75,floor+.95,3,2.5,1.1,.24),...(floor?[F.box(0,floor-.2,1.4,6,.2,2.9)]:[]));return s;};
test('ventana: con el botón se pasa; caminando con cuidado y corriendo de un salto',()=>{
 for(const [run,kind,act] of [[false,'ventana','Pasar por la ventana'],[true,'clavado','Saltar por la ventana']]){const w=M.walker(hole(),M.traits(STRONG),{at:[.12,0,2.4]});w.step(1/60,{run});assert.equal(w.offer.act,act);w.step(1/60,{act:true,run});assert.equal(w.script.kind,kind);hold(w,120,{});assert.equal(w.mode,'ground');assert.ok(w.pos[2]>3.4&&Math.abs(w.pos[1])<.05);}
});
test('ventana alta: caminando te cuelgas por fuera y puedes volver a entrar; corriendo saltas y caes',()=>{
 const s=hole(4),w=M.walker(s,M.traits(STRONG),{at:[0,4,2.4]});w.step(1/60,{act:true});hold(w,150,{z:1,v:1});assert.equal(w.mode,'hang');assert.ok(w.pos[2]>3.2);assert.ok(Math.abs(Math.cos(w.yaw)+1)<.05,'mira a la pared');
 hold(w,3,{});hold(w,140,i=>i<60?{v:1,z:-1}:{});assert.equal(w.mode,'ground');assert.ok(w.pos[2]<2.8&&w.pos[1]>3.9,'volvió a entrar');
 const said=[],q=M.walker(hole(4),M.traits(STRONG),{at:[0,4,2.4],tell:e=>said.push(e)});q.step(1/60,{act:true,run:true});hold(q,150,{});assert.equal(q.mode,'ground');assert.ok(q.pos[1]<.05);assert.equal(said.find(e=>e.kind==='caida')?.dice,1);
});
test('una ventana tapada o demasiado chica no se ofrece',()=>{const s=hole();s.add(F.box(0,0,3.6,2,2.6,.3));const w=M.walker(s,M.traits(STRONG),{at:[0,0,2.4]});w.step(1/60,{});assert.doesNotMatch(w.offer.act,/ventana/);const q=M.walker(world(F.box(0,0,3,6,1,.24),F.box(0,1.4,3,6,2,.24)),M.traits(STRONG),{at:[0,0,2.4]});q.step(1/60,{});assert.doesNotMatch(q.offer.act,/ventana/);});
// Un esqueleto sencillo con las proporciones del Motor de personajes: basta para ver dónde caen manos y pies.
function bones(){const N=[],home=[],parent=[],slot={};const add=(n,p,h)=>{slot[n]=N.length;N.push(n);parent.push(p?slot[p]:-1);home.push(h);};add('Hips',null,[0,.52,0]);add('Spine','Hips',[0,.08,0]);add('Chest','Spine',[0,.1,0]);add('Neck','Chest',[0,.13,0]);add('Head','Neck',[0,.05,0]);
 for(const [s,m] of [['L',1],['R',-1]]){add('Shoulder'+s,'Chest',[m*.03,.1,0]);add('UpperArm'+s,'Shoulder'+s,[m*.07,0,0]);add('Forearm'+s,'UpperArm'+s,[m*.03,-.16,0]);add('Hand'+s,'Forearm'+s,[m*.02,-.15,0]);add('Fingers'+s,'Hand'+s,[0,-.04,0]);add('Thumb'+s,'Hand'+s,[0,-.02,.02]);add('Thigh'+s,'Hips',[m*.05,-.02,0]);add('Shin'+s,'Thigh'+s,[0,-.23,0]);add('Foot'+s,'Shin'+s,[0,-.23,0]);add('Toes'+s,'Foot'+s,[0,-.03,.06]);}
 const now=new Float64Array(N.length*4),hip=[0,.52,0],reset=()=>{now.fill(0);for(let i=3;i<now.length;i+=4)now[i]=1;hip.splice(0,3,0,.52,0);};reset();return {rig:{slot,now,hip,home,parent,scale:1.75},reset};}
test('los brazos no se cruzan: la mano izquierda siempre toma el lado izquierdo',()=>{
 const cases=[['escalera',tower(),[0,0,.6],{z:1}],['muro',world(F.box(0,0,3,6,6,3,0,{grip:'hiedra'})),[0,0,1],i=>({z:1,act:i===20})],['borde',world(F.box(0,0,3,6,2.4,3)),[0,0,1],i=>({z:1,act:i===20})],['puerta',shut(),[0,0,1.4],{z:1}],['ventana',hole(),[0,0,2.4],i=>({act:i===1})]];
 for(const [name,s,pos,input] of cases){const w=M.walker(s,M.traits(STRONG),{at:pos}),b=bones(),l=B.create(b,s,{height:1.75}),seen=new Set();hold(w,150,input,v=>{b.reset();l.set(v,v.pos,v.yaw,1/60);b.rig.pose();const k=v.script?v.script.kind:v.mode;seen.add(k);if(k==='ground'||k==='air')return;const u=[Math.cos(v.yaw),-Math.sin(v.yaw)],off=n=>{const p=l.where(n);assert.ok(p.every(Number.isFinite),name);return (p[0]-v.pos[0])*u[0]+(p[2]-v.pos[2])*u[1];};assert.ok(off('HandL')>off('HandR')+.05,name+' manos cruzadas en '+k);assert.ok(off('FootL')>off('FootR'),name+' pies cruzados en '+k);});assert.ok(seen.size>1,name+' '+[...seen]);}
});
test('en la escalera las manos caen en peldaños de verdad y siempre queda un pie firme',()=>{
 const s=tower(),w=M.walker(s,M.traits(STRONG),{at:[0,0,.6]}),b=bones(),l=B.create(b,s,{height:1.75});let n=0;hold(w,150,{z:1},v=>{b.reset();l.set(v,v.pos,v.yaw,1/60);b.rig.pose();if(v.mode!=='ladder'||l.state.climb<1)return;n++;const firm=['FootL','FootR'].filter(f=>{const y=l.where(f)[1];return Math.abs(y/.3-Math.round(y/.3))<.35;});assert.ok(firm.length>=1);for(const h of ['HandL','HandR'])assert.ok(Math.abs(l.where(h)[2]-1.42)<.26,h+' lejos '+l.where(h)[2]);});assert.ok(n>40);
});
test('las casas del campo traen puertas con hoja, una con llave, y escaleras que llegan al tejado',()=>{
 assert.equal(place.doors.length,3);assert.equal(place.doors.filter(d=>d.locked).length,1);assert.equal(S.ladders.size,4);
 for(const l of S.ladders){const w=M.walker(S,M.traits(STRONG),{at:[l.at[0]+l.n[0]*.9,l.y0,l.at[1]+l.n[2]*.9],yaw:Math.atan2(-l.n[0],-l.n[2])});let top=0;hold(w,1500,()=>({x:-l.n[0],z:-l.n[2]}),v=>{if(v.mode==='ground')top=Math.max(top,v.pos[1]);});assert.ok(top>l.y1-.4,'no llega '+top+' de '+l.y1);}
});

// ---- puertas a mano, arma en mano y lo que la gente nota
const G=require(D+'fh-mundo-gente.js'),V=require(D+'fh-mundo-funda.js');
const grab=(s,o={})=>{const w=M.walker(s,M.traits(STRONG),{at:[0,0,2.1],...o});w.step(1/60,{swing:0});assert.equal(w.offer.act,'Abrir');return w;};
test('puerta a mano: sigue al ratón, se queda donde la sueltas y nunca pasa de 90 grados',()=>{
 const s=shut(),d=s.doors[0],heard=[];s.noise=e=>heard.push(e);const w=grab(s);hold(w,30,{act:true,swing:0});assert.equal(w.mode,'door');hold(w,60,{act:true,swing:-.01});assert.ok(Math.abs(d.angle+.6)<.05,'ángulo '+d.angle);const h=w.task.hold;assert.ok(at(w,h[0],h[2])<.85,'la manija al alcance');
 assert.equal(s.ray([.3,1.5,0],[0,0,1],9)!==null||s.ray([-.2,1.5,0],[0,0,1],9)!==null,true,'a medias todavía tapa');hold(w,20,{act:false,swing:0});assert.equal(w.mode,'ground');assert.ok(Math.abs(d.angle+.6)<.05,'se queda entornada');assert.equal(heard.length,0,'despacio no suena');
 const q=shut(),e=q.doors[0],v=grab(q);hold(v,260,{act:true,swing:-.02});assert.ok(Math.abs(e.angle+Math.PI/2)<1e-6);
});
test('puerta de golpe: un tirón la avienta, suena lejos, y cerrarla de golpe también',()=>{
 const s=shut(),d=s.doors[0],heard=[];s.noise=e=>heard.push(e);const w=grab(s);hold(w,24,{act:true,swing:0});hold(w,6,{act:true,swing:-.3});hold(w,60,{act:false,swing:0});assert.equal(w.mode,'ground');assert.ok(Math.abs(d.angle)>1.5);assert.ok(Math.max(...heard.map(e=>e.r))>10,JSON.stringify(heard.map(e=>e.r)));
 const slow=shut(),far=[];slow.noise=e=>far.push(e.r);hold(M.walker(slow,M.traits(STRONG),{at:[0,0,1.8]}),160,{z:1,crouch:true});assert.ok(slow.doors[0].open);assert.ok(Math.max(...far)<=2,'agachado casi no suena '+far);
 heard.length=0;d.move(1,0,w);d.spin=7;for(let i=0;i<60;i++)d.tick(1/60);assert.ok(Math.abs(d.angle)<1e-9);assert.ok(heard.some(e=>e.what==='cierra'&&e.r>12));
});
const armed=(w,on)=>{w.armed={side:'R',time:.8};w.drawn=on;w.draw=on?1:0;return w;};
test('escalera con el arma en la mano: subir es 20 % más lento, bajar casi igual; envainada no estorba',()=>{
 const time=(on,down)=>{const w=armed(M.walker(tower(6),M.traits(STRONG),{at:[0,0,.6]}),on);hold(w,40,{z:1});assert.equal(w.mode,'ladder');w.pos[1]=down?5:1;const y=w.pos[1];hold(w,60,{z:down?-1:1,v:down?-1:1});return Math.abs(w.pos[1]-y);};
 assert.ok(Math.abs(time(true,false)/time(false,false)-.8)<.02);assert.ok(time(true,true)/time(false,true)>.93);
});
test('escalar pide las dos manos: el arma se guarda antes de empezar',()=>{
 const s=world(F.box(0,0,3,6,6,3,0,{grip:'hiedra'})),said=[],w=armed(M.walker(s,M.traits(STRONG),{at:[0,0,1],tell:e=>said.push(e.kind)}),true);hold(w,20,{z:1});hold(w,3,{z:1,act:true});assert.equal(w.mode,'ground');assert.ok(said.includes('guarda'));hold(w,70,{});assert.equal(w.mode,'climb');assert.equal(w.draw,0);
});
test('una barda se salta de lado con la mano libre; sin lugar a los costados, de frente',()=>{
 const vault=(s,on)=>{const w=armed(M.walker(s,M.traits(STRONG),{at:[0,0,1.5]}),on);let k;hold(w,150,{z:1},v=>{if(v.script)k=v.script;});assert.equal(k.kind,'pasar');assert.ok(w.pos[2]>3.4);return k.plant;};const low=()=>world(F.box(0,0,3,6,.9,.3));
 assert.ok(vault(low(),false));assert.equal(vault(low(),true),'L','la derecha lleva la espada');const tight=low();tight.add([F.box(-.62,0,3,.5,3,1.6),F.box(.62,0,3,.5,3,1.6)]);assert.equal(vault(tight,false),null);
});
test('corriendo, la barda no frena: se pasa de una y se cae lejos; con algo detrás, se cae antes',()=>{
 const run=(...more)=>{const w=M.walker(world(F.box(0,0,3,6,.9,.3),...more),M.traits(STRONG),{at:[0,0,0]});let k,slow=9,z=0,high=0,end;for(let i=0;i<200&&!end;i++){const was=w.script;w.step(1/60,{z:1,run:true});if(w.script){k=w.script;slow=Math.min(slow,(w.pos[2]-z)*60);high=Math.max(high,w.pos[1]);assert.ok(k.plant&&k.arc);}else if(was)end=[...w.pos];z=w.pos[2];}return{k,slow,high,end,v:Math.hypot(w.vel[0],w.vel[2])};};
 const r=run();assert.ok(r.slow>2.5,'nunca se detiene: '+r.slow);assert.ok(r.high<.9,'la cadera pasa rozando, no de pie encima');assert.ok(r.end[2]>3.9);assert.ok(r.v>2.5);const t=run(F.box(0,0,4.6,6,3,.4));assert.ok(t.end[2]<4.4&&t.end[2]>3.2);
});
test('colgado, el cuerpo queda a donde dan sus brazos y llega ahí sin brincar',()=>{
 const w=M.walker(world(F.box(0,0,3,6,2.5,3)),M.traits(STRONG),{at:[0,0,2-.9]});w.grasp=1.6;let y=null,jump=0,hung=0;for(let i=0;i<240&&hung<30;i++){w.step(1/60,{z:hung?0:1,act:i===20,run:false});if(w.mode==='hang'){if(y!==null)jump=Math.max(jump,Math.abs(w.pos[1]-y));hung++;}y=w.pos[1];}
 assert.equal(w.mode,'hang');assert.ok(Math.abs(w.pos[1]-(2.5-1.6))<.01,String(w.pos[1]));assert.ok(jump<.2,'brinco '+jump);for(let i=0;i<150;i++)w.step(1/60,{act:i===0});assert.ok(Math.abs(w.pos[1]-2.5)<.05);
});
test('instinto: caminar o correr hacia un vacío que lastima no cuesta vida; se frena y se descuelga',()=>{
 const go=(h,{grip=null,run=false,who={str:10},steps=700}={})=>{const s=world({...F.box(0,0,0,6,h,3),grip}),said=[],modes=[],w=M.walker(s,M.traits(who),{at:[0,h,0],roll:()=>1,tell:e=>said.push(e.kind)});for(let i=0;i<steps;i++){w.step(1/60,{z:1,v:1,run});if(modes[modes.length-1]!==w.mode)modes.push(w.mode);}return{w,said,modes};};
 for(const run of [false,true]){const a=go(3.2,{run});assert.equal(a.w.mode,'ground');assert.ok(a.w.pos[1]<.01);assert.ok(a.modes.includes('hang'));assert.ok(!a.said.includes('caida'));}
 const b=go(7);assert.equal(b.w.mode,'hang','no se suelta por seguir empujando');for(let i=0;i<5;i++)b.w.step(1/60,{});for(let i=0;i<200;i++)b.w.step(1/60,{z:1,v:-1});assert.ok(b.said.includes('caida'),'si insiste de verdad, cae');
 const c=go(7,{grip:'roca',who:{str:16,prof:3,athletics:1}});assert.ok(c.modes.includes('climb'));assert.equal(c.w.mode,'ground');assert.ok(!c.said.includes('caida'));
 const d=go(1.5,{steps:120});assert.ok(!d.modes.includes('hang'),'lo bajito se brinca');
 const e=go(4,{steps:30}).w;for(let i=0;i<240;i++)e.step(1/60,{x:.25,z:.2});assert.ok(e.pos[1]>3.9&&e.pos[2]<1.5);
});
test('soltarse de lo alto al escalar pide confirmar',()=>{
 const w=M.walker(world({...F.box(0,0,3,6,8,1),grip:'roca'}),M.traits({str:16,prof:3,athletics:1}),{at:[0,0,2]});for(let i=0;i<400&&w.pos[1]<4.5;i++)w.step(1/60,{z:1,act:i===2});assert.equal(w.mode,'climb');w.step(1/60,{act:true});assert.equal(w.mode,'climb');w.step(1/60,{});w.step(1/60,{act:true});assert.equal(w.mode,'air');
});
const folk=(o={})=>({name:'Guardia',dc:12,w:{pos:[0,0,0],yaw:0,height:1.7},...o});
test('la gente ve hacia donde voltea la cabeza, no hacia donde camina',()=>{
 const p=folk(),front=[0,0,6],left_=[6,0,1];assert.ok(G.sees(p,front).look);assert.ok(!G.sees(p,left_).look);p.gaze=[1.2,0];assert.ok(!G.sees(p,front,{speed:.5}).look,'volteó a otro lado');assert.ok(G.sees(p,left_).look);assert.ok(!G.sees({...folk(),gaze:[0,0]},[0,0,-2],{speed:4}).look,'nadie ve a su espalda');
});
test('un portazo se oye lejos y las paredes lo apagan; al oírlo, voltea',()=>{
 const s=world(),p=folk(),e={at:[0,1,12],r:14};assert.ok(G.hears(s,p,e));assert.ok(!G.hears(world(F.box(0,0,5,8,3,.3)),p,e));assert.ok(!G.hears(s,p,{...e,r:5}));p.heed={at:[5,1,.5],t:2};for(let i=0;i<40;i++)G.head(p,1/60);assert.ok(p.gaze[0]>1);
});
test('con el arma en la mano cuesta más convencer; enfundada, menos; un bastón de mago no asusta',()=>{
 const p=folk(),calm=G.difficulty(p,{});G.mood(p,{drawn:true,seen:true},.1);assert.ok(G.difficulty(p,{drawn:true})>=calm+5);G.mood(p,{drawn:false,seen:true},1);const after=G.difficulty(p,{});assert.ok(after>calm&&after<calm+7);G.mood(p,{},20);assert.equal(G.difficulty(p,{}),calm);
 const q=folk();G.mood(q,{drawn:true,focus:true,seen:true},.1);assert.equal(G.difficulty(q,{drawn:true,focus:true}),calm);const r=folk();G.mood(r,{drawn:true,seen:false},.1);assert.equal(r.wary,0,'si no la ve, no cuenta');
});
const U=require(D+'fh-mundo-bulto.js'),{rot:spin}=require(D+'fh-mundo-cuerpo.js');
test('cada arma del manual tiene dónde guardarse, sin arrastrar por el suelo, y las espadas llevan funda a su medida',()=>{
 const keep={Path2D:globalThis.Path2D,FHPersonajes:globalThis.FHPersonajes,OffscreenCanvas:globalThis.OffscreenCanvas,document:globalThis.document};globalThis.Path2D=class{constructor(){return new Proxy(this,{get:()=>()=>{}});}};globalThis.document={};
 try{require('../juego/personajes/fh-personajes.js');globalThis.FHPersonajesFuente();const any=()=>new Proxy(()=>{},{get:()=>()=>{}}),ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='getImageData'?()=>({data:new Uint8ClampedArray(64*64*4),width:64,height:64}):any,set:(t,k,v)=>(t[k]=v,true)}),shop=globalThis.FHPersonajes.create({makeCanvas:n=>({width:n,height:n,getContext:()=>ctx})});
  const want={longsword:'vaina Hips',greatsword:'vaina Hips',rapier:'vaina Hips',scimitar:'vaina Hips',shortsword:'vaina Hips',dagger:'vaina Hips',mace:'anilla Hips',handaxe:'anilla Hips',warhammer:'anilla Hips',greataxe:'correa Chest',maul:'correa Chest',quarterstaff:'correa Chest',halberd:'correa Chest',longbow:'correa Chest'};
  for(const speciesId of ['human','halfling'])for(const weaponId in want){const data=shop.actor('a',{profile:{seed:'x',name:'x',classId:'fighter',speciesId,armorId:'leather',weaponId},size:64,clips:['Reposo','Reposo·libre']}),f=V.fit(data),g=V.build(f),k=data.scale;/* un mediano mide un metro: la maza y el martillo de guerra no le cuelgan del cinto, van a la espalda */assert.equal(f.style+' '+f.bone,speciesId==='halfling'&&['mace','warhammer'].includes(weaponId)?'correa Chest':want[weaponId],weaponId+' '+speciesId);assert.deepEqual(data.clips.map(c=>c.name),['Reposo','Reposo·libre']);
   const y=[f.up,-f.down].map(v=>(f.base[1]+f.p[1]+f.d[1]*v)*k);assert.ok(Math.min(...y)>.04,weaponId+' toca el suelo '+y);assert.ok(g.position.every(Number.isFinite)&&g.index.length>100);assert.equal(f.focus,weaponId==='quarterstaff');
   // guardada, no se mete en la cabeza (tampoco al voltear), el tronco ni las piernas
   const J=[];data.bones.forEach((b,i)=>{J[i]=b.parent<0?[...b.at]:J[b.parent].map((v,k)=>v+b.at[k]);});const at_=n=>J[data.bones.findIndex(b=>b.name===n)];for(const turn of [-.5,0,.5])for(const v of f.probe){const w=spin(f.q,v).map((x,i)=>x+f.p[i]+f.base[i]),hit=U.depth(f.vol,w,n=>({p:at_(n),q:n==='Head'?[0,Math.sin(turn/2),0,Math.cos(turn/2)]:[0,0,0,1]}),n=>/Arm|Fore|Falda/.test(n));assert.ok(!hit||hit.d*k<.02,weaponId+' '+speciesId+' se mete '+JSON.stringify(hit));}
   if(['greatsword','greataxe','maul','halberd'].includes(weaponId))assert.ok(Math.abs(f.reach2*k)>.1,'segunda mano en el mango');
   if(f.style==='vaina'){assert.ok(Math.abs(f.rows[f.rows.length-1][0]-f.up)<.03/k,'la funda llega a la punta');assert.ok(f.slit<f.long*.5);assert.equal(Math.sign(f.p[0]),weaponId==='dagger'?-1:1,'la espada va al lado contrario de la mano');}}
 }finally{for(const k in keep)if(keep[k]===undefined)delete globalThis[k];else globalThis[k]=keep[k];}
});
test('techo bajo: hasta alguien muy alto se dobla y pasa, y el cuerpo sabe a qué altura está el techo',()=>{
 for(const height of [1.8,2.13]){const w=M.walker(world(F.box(0,1.18,5,4,.4,4)),M.traits({...STRONG,height}),{at:[0,0,1]});let roof=9;hold(w,600,{z:1},v=>{if(v.low)roof=Math.min(roof,v.roof);});assert.ok(w.pos[2]>7.5,height+' llegó a '+w.pos[2]);assert.ok(Math.abs(roof-1.18)<.08,String(roof));assert.equal(w.roof,null);}
});
test('al lado de una escalera o un mueble pegado al muro no se brinca a través de la pared',()=>{
 const s=()=>world(F.box(0,0,3,3,.95,1),F.box(0,0,3.7,8,7,.24));for(const run of [false,true])for(const push of [false,true]){const w=M.walker(s(),M.traits(STRONG),{at:[0,0,1]});for(let i=0;i<400;i++){w.step(1/60,{z:1,run,act:push&&i%40===5});assert.ok(w.pos[2]<3.7,'cruzó el muro');}}
 const h=place.houses[0],c=Math.cos(h.yaw),n=Math.sin(h.yaw),at=(u,v)=>[h.center[0]+u*c+v*n,0,h.center[1]-u*n+v*c];for(const u of [.6,1.3,2])for(const run of [false,true]){const p=at(u,-1.2);p[1]=S.floorAt(p[0],p[2],h.y+.5).y;const w=M.walker(S,M.traits(STRONG),{at:p});for(let i=0;i<260;i++){w.step(1/60,{x:-n,z:-c,run,act:i%50===9});const x=w.pos[0]-h.center[0],z=w.pos[2]-h.center[1],v=x*n+z*c;assert.ok(v>-h.half[1],'salió por la pared desde '+u);}}
});
test('brincar bajo un piso no agarra el de arriba ni manda de lado a través de la casa',()=>{
 const s=world(F.box(0,0,2,1.2,.8,1),F.box(0,2.6,0,12,.2,12));let last=null;const w=M.walker(s,M.traits(STRONG),{at:[0,0,0]});for(let i=0;i<400;i++){w.step(1/60,{z:1,act:i%35===3});assert.ok(w.pos[1]<2.2,'atravesó el techo');if(last)assert.ok(Math.hypot(w.pos[0]-last[0],w.pos[2]-last[2])<.25,'salto de lado');last=[...w.pos];}
});
const LEAN={height:1.8,girth:{wide:.56,deep:.32,pack:.13}},pair=w=>world(F.box(-2-w/2,0,3,4,2.6,1.6),F.box(2+w/2,0,3,4,2.6,1.6));
function squeeze(gap,{back=false,drawn=false,...who}={}){const said=[],w=M.walker(pair(gap),M.traits({...STRONG,...LEAN,...who}),{at:[.12,0,.5],tell:e=>said.push(e)});if(back||drawn){w.armed={side:'R',two:true,time:.8,back};w.drawn=drawn;w.draw=drawn?1:0;}let side=0,held=false,t=0;for(;t<800&&w.pos[2]<5;t++){const dx=-w.pos[0],dz=6-w.pos[2],l=Math.hypot(dx,dz);w.step(1/60,{x:dx/l,z:dz/l});side=Math.max(side,w.slim);held=held||w.drawn;}for(let i=0;i<150;i++)w.step(1/60,{});return {w,said,side,held,through:w.pos[2]>4.5,t:t/60};}
test('paso angosto: de frente si cabe, de lado y despacio si no, y si el cuerpo no da, no pasa y lo dice',()=>{
 const wide=squeeze(1.2),side=squeeze(.42),tight=squeeze(.3);assert.ok(wide.through&&wide.side===0);assert.ok(side.through&&side.side===1&&side.t>wide.t*1.2);assert.equal(side.w.slim,0,'al salir vuelve a andar de frente');assert.ok(!tight.through);assert.ok(tight.said.some(e=>e.kind==='angosto'&&e.need>e.width));
 assert.ok(squeeze(.3,{height:1,girth:{wide:.34,deep:.2,pack:.08}}).through,'un cuerpo menudo sí cabe');assert.ok(!squeeze(.42,{girth:{wide:.8,deep:.46,pack:.13}}).through,'uno corpulento no');
});
test('un arma a la espalda abulta: si estorba la lleva en la mano y la vuelve a colgar al salir',()=>{
 const a=squeeze(.40,{back:true});assert.ok(a.through&&a.held);assert.ok(a.said.some(e=>e.kind==='angosto'&&e.pack));assert.equal(a.w.drawn,false);const b=squeeze(.55,{back:true});assert.ok(b.through&&!b.held,'con lugar de sobra no la toca');const c=squeeze(.40,{back:true,drawn:true});assert.ok(c.through&&c.w.drawn,'si ya la traía en la mano, se queda en la mano');
 const w=M.walker(pair(.40),M.traits({...STRONG,...LEAN}),{at:[0,0,3]});w.armed={side:'R',back:true,time:.5};w.drawn=true;w.draw=1;hold(w,20,{z:1});assert.equal(w.sheathe(false),false,'adentro no se la puede colgar');
});
test('pecho a tierra: pasa donde agachado no, a media velocidad, y no se levanta sin lugar',()=>{
 const s=()=>world(F.box(0,.5,4,6,2,2)),low=M.walker(s(),M.traits({...STRONG,...LEAN}),{at:[0,0,1]});hold(low,400,{z:1,crouch:true});assert.ok(low.pos[2]<3.1,'agachado no pasa');
 const w=M.walker(s(),M.traits({...STRONG,...LEAN}),{at:[0,0,2.2]});hold(w,30,{z:1});assert.equal(w.offer.act,'Pecho a tierra');w.step(1/60,{z:1,act:true});hold(w,60,{});assert.ok(w.lying&&w.prone===1);const z=w.pos[2];hold(w,60,{z:1});const v=w.pos[2]-z;assert.ok(v>.3&&v<=w.who.walk*.5+.02,'avanzó '+v);
 while(w.pos[2]<4)w.step(1/60,{z:1});assert.equal(w.lie(false),false);assert.ok(w.lying);hold(w,400,{z:1});assert.ok(w.pos[2]>6);assert.ok(w.lie(false));hold(w,90,{});assert.equal(w.prone,0);
 const wall=M.walker(world(F.box(0,0,3,8,2,.4)),M.traits({...STRONG,...LEAN}),{at:[0,0,.8]});wall.lie(true);hold(wall,400,{z:1});assert.ok(wall.pos[2]+.42*1.8<2.9,'la cabeza no entra en el muro');
});
test('pecho a tierra nadie se cae de una orilla',()=>{const w=M.walker(world(F.box(0,0,0,6,3,6)),M.traits({...STRONG,...LEAN}),{at:[0,3,0]});w.lie(true);hold(w,900,{z:1});assert.ok(w.pos[1]>2.9&&w.pos[2]<3.1);});
test('asomarse: el cuerpo se queda en su sitio y la cobertura baja de total a media o tres cuartos',()=>{
 const s=world(F.box(0,0,1,2,2.5,.3)),eye=[0,1.6,9],w=M.walker(s,M.traits({...STRONG,...LEAN}),{at:[.75,0,.5]});assert.equal(M.hiding(s,w,[eye]).level,'total');assert.ok(w.canPeek(0));const p=[...w.pos];hold(w,60,{peek:true,look:0});const h=M.hiding(s,w,[eye]);assert.ok(['media','tres cuartos'].includes(h.level),h.level);assert.ok(h.peek&&h.sneak&&h.advantage&&h.bonus>=2);assert.ok(Math.hypot(w.pos[0]-p[0],w.pos[2]-p[2])<.05);assert.ok(!s.ray([w.pos[0]+w.shift()[0],1.67,w.pos[2]],[0,0,1],4),'ya ve');hold(w,60,{});assert.equal(w.lean,0);assert.equal(M.hiding(s,w,[eye]).level,'total');
 const b=world(F.box(0,0,1,4,1.2,.3)),c=M.walker(b,M.traits({...STRONG,...LEAN}),{at:[0,0,.5]});hold(c,60,{crouch:true});assert.equal(M.hiding(b,c,[eye]).level,'total');hold(c,60,{crouch:true,peek:true,look:0});assert.equal(c.nook.kind,'arriba');assert.equal(M.hiding(b,c,[eye]).level,'tres cuartos');hold(c,60,{crouch:true});assert.ok(c.crouch>.8);
 assert.ok(!M.walker(world(),M.traits(STRONG),{at:[0,0,0]}).canPeek(0),'en campo abierto no hay de qué');
});
test('el campo tiene pasos para cada complexión',()=>{for(const [x,deep,ok] of [[16.23,.32,true],[17.66,.27,true],[17.66,.40,false]]){const w=M.walker(S,M.traits({...STRONG,height:1.8,girth:{wide:.56,deep}}),{at:[x,0,6.8]});for(let i=0;i<700&&w.pos[2]<11;i++){const dx=x-w.pos[0],dz=11.5-w.pos[2],l=Math.hypot(dx,dz);w.step(1/60,{x:dx/l,z:dz/l});}assert.equal(w.pos[2]>10.5,ok,x+' '+deep+' '+w.pos[2]);}});
const pull=(o,at,yaw,f,n=300)=>{const s=shut(o),d=s.doors[0],w=M.walker(s,M.traits(LEAN),{at,yaw});let far=0,jump=0,last=[...w.pos];hold(w,n,f,v=>{if(v.task&&v.task.grip>.9){const h=v.task.hold;far=Math.max(far,Math.hypot(h[0]-v.pos[0],h[2]-v.pos[2]));}jump=Math.max(jump,Math.hypot(v.pos[0]-last[0],v.pos[2]-last[2]));last=[...v.pos];});return {d,w,far,jump};};
test('puerta: de cualquier cara se empuja o se jala, con la manija más cercana y sin jalones al cuerpo',()=>{
 for(const k of [1,-1]){const at=[0,0,3-k*.8],yaw=k>0?0:Math.PI;for(const way of [1,-1]){const r=pull({},at,yaw,i=>({act:i>2&&i<200,swing:i>30&&i<150?way*.013:0}));assert.ok(r.d.angle*way>1.4,`cara ${k} hacia ${way}: ${r.d.angle}`);assert.equal(r.w.mode,'ground');assert.ok(r.far<.85,'manija a '+r.far);assert.ok((3-r.w.pos[2])*k>.25,'se queda de su lado: '+r.w.pos[2]);assert.ok(r.jump<.09,'brinco '+r.jump);}
  const w=M.walker(shut(),M.traits(LEAN),{at,yaw});hold(w,3,{act:true});assert.equal(Math.sign(w.task.s),k,'toma la manija de su cara');const t=pull({},at,yaw,i=>({act:i>2&&i<5}));assert.ok(Math.abs(t.d.angle)>1.5,'un toque la abre toda '+t.d.angle);assert.ok((3-t.w.pos[2])*k>.25,'sin cruzar');}
});
test('puerta de un solo sentido: por un lado se empuja y por el otro se jala, y andando se pasa igual',()=>{
 for(const only of [1,-1])for(const k of [1,-1]){const r=pull({only},[0,0,3-k*2],k>0?0:Math.PI,{z:k},400);assert.ok(r.d.angle*only>1.4);assert.ok((r.w.pos[2]-3)*k>1,`${only} ${k} se quedó en ${r.w.pos[2]}`);}
});
test('ni una mesa, ni una esquina, ni el borde de una ventana hacen agacharse',()=>{
 const table=()=>world(F.box(0,.7,2,1.5,.07,.8)),cases=[[table(),[0,0,.8]],[table(),[.9,0,.8]],[world(F.box(0,.9,2,1.2,.08,.4),F.box(0,0,2.2,3,3,.24)),[0,0,.8]],[world(F.box(.55,1.3,2,.8,.5,2)),[0,0,.5]]];
 for(const [i,[s,at]] of cases.entries()){const w=M.walker(s,M.traits(LEAN),{at});let most=0;hold(w,200,{z:1},v=>{most=Math.max(most,v.crouch);});assert.ok(most<.05,`caso ${i}: ${most}`);if(!i)assert.ok(w.pos[2]<1.4&&w.pos[1]===0,'la mesa frena y no se sube solo');}
});
test('puertas del campo: abrir, cerrar y volver a abrir a toques, sin dar un paso ni cambiar de lado',()=>{
 for(const d of place.doors)for(const k of [1,-1])for(const a of [.15,.55,.95]){const p=[d.hinge[0]+d.dir[0]*a+d.n[0]*.6*k,0,d.hinge[1]+d.dir[1]*a+d.n[1]*.6*k];p[1]=S.floorAt(p[0],p[2],d.y+.4).y;const was=d.locked;d.locked=false;d.turn(0);d.way=0;
  const w=M.walker(S,M.traits(LEAN),{at:p,yaw:Math.atan2(-d.n[0]*k,-d.n[1]*k)}),side=()=>((w.pos[0]-d.hinge[0])*d.n[0]+(w.pos[2]-d.hinge[1])*d.n[1])*k,name=`puerta ${place.doors.indexOf(d)} lado ${k} a ${a}`;
  for(const open of [true,false,true]){hold(w,240,i=>({act:i>2&&i<5}),()=>assert.ok(side()>.15,name+' cambió de lado'));assert.equal(Math.abs(d.angle)>1.4,open,name+' '+d.angle);if(!open)assert.equal(d.angle,0,'cierra del todo');}
  d.turn(0);d.way=0;d.locked=was;}
});
test('la hoja nunca atraviesa a quien la mueve: abrir y cerrar deja a cada quien de su lado y en su sitio',()=>{
 for(const only of [0,1,-1])for(const k of [1,-1])for(const a of [.15,.55,.95])for(const drag of [0,1,-1]){if(drag*only<0)continue;const s=shut({only}),d=s.doors[0],yaw=k>0?0:Math.PI,w=M.walker(s,M.traits(LEAN),{at:[-.54+a,0,3-k*.6],yaw}),name=`${only} ${k} ${a} ${drag}`;
  const where=()=>{const u=d.frame().d,x=w.pos[0]-d.hinge[0],z=w.pos[2]-d.hinge[1],t=Math.max(0,Math.min(d.w,x*u[0]+z*u[1]));return {off:Math.hypot(x-u[0]*t,z-u[1]*t),r:Math.hypot(x,z)};};let face=d.face(w.pos);const spots=[];
  for(const turn of [1,-1,1]){hold(w,260,i=>drag?{act:i>2&&i<200,swing:i>30&&i<150?drag*turn*.013:0}:{act:i>2&&i<5},()=>{const q=where(),f=d.face(w.pos);assert.ok(q.off>.24,name+' la toca a '+q.off);if(f!==face){assert.ok(q.r>d.w+.15,name+' la cruzó');face=f;}});assert.equal(Math.abs(d.angle)>1.4,turn>0,name+' '+d.angle);spots.push([...w.pos]);}
  if(a>.5)for(const p of spots)assert.ok(p[0]-d.hinge[0]>.42,name+' acabó del lado de la bisagra');
 }
});
test('con la manija tomada se camina: la hoja sigue al cuerpo, no lo atraviesa, y si no da más se suelta',()=>{
 for(const only of [0,1,-1])for(const k of [1,-1])for(let r=0;r<8;r++)for(const drag of [0,1,-1]){const s=shut({only}),d=s.doors[0],w=M.walker(s,M.traits(LEAN),{at:[0,0,3-k*.7],yaw:k>0?0:Math.PI}),t=r*Math.PI/4,name=`${only} ${k} ${r*45} ${drag}`;let last=[...w.pos],went=0;
  hold(w,200,i=>({act:i>2&&i<180,swing:i>30&&i<150?drag*.013:0,x:i>30?Math.sin(t):0,z:i>30?Math.cos(t):0}),()=>{const step=Math.hypot(w.pos[0]-last[0],w.pos[2]-last[2]);went+=step;last=[...w.pos];if(w.mode!=='door')return;const u=d.frame().d,x=w.pos[0]-d.hinge[0],z=w.pos[2]-d.hinge[1],q=Math.max(0,Math.min(d.w,x*u[0]+z*u[1]));assert.ok(Math.hypot(x-u[0]*q,z-u[1]*q)>.24,name+' la toca');assert.ok(step<.07,name+' brinco '+step);});assert.ok(went>.1,name+' no anduvo');}
 // Hacia atrás la abre jalando; hacia adelante, empujando y cruza.
 for(const [only,z] of [[1,-1],[-1,1]]){const s=shut({only}),d=s.doors[0],w=M.walker(s,M.traits(LEAN),{at:[.2,0,2.3]});hold(w,120,i=>({act:i>2,swing:0,z:i>25?z:0}));assert.ok(d.angle*only>.6,'andando la mueve '+d.angle);if(z>0){hold(w,60,{act:true,swing:0,z});assert.ok(w.pos[2]>3.4,'cruza con ella '+w.pos[2]);}}
});
test('camina hacia el marco y se acomoda a la entrada; a lo largo del muro nadie lo desvía',()=>{
 for(const k of [1,-1])for(const x of [-.75,-.45,0,.4,.8]){const w=M.walker(shut(),M.traits(LEAN),{at:[x,0,3-k*1.1],yaw:k>0?0:Math.PI});hold(w,330,{z:k});assert.ok((w.pos[2]-3)*k>.6,`desde ${x} hacia ${k} se quedó en ${w.pos}`);}
 const w=M.walker(shut(),M.traits(LEAN),{at:[-1.6,0,2.4]});hold(w,110,{x:1});assert.ok(Math.abs(w.pos[2]-2.4)<.02,'derecho junto al muro');
});
test('escalar va por ciclos: el paso rápido y el lento promedian la velocidad de la hoja, y las manos y los pies se turnan',()=>{
 const wall=()=>world({...F.box(0,0,3,6,14,1),grip:'hiedra'}),who=M.traits({...STRONG,prof:3,athletics:1,height:1.75}),s=wall(),w=M.walker(s,who,{at:[0,0,2]}),b=bones(),l=B.create(b,s,{height:1.75}),N=['HandL','HandR','FootL','FootR'];const draw=()=>{b.reset();l.set(w,w.pos,w.yaw,1/60);b.rig.pose();return N.map(n=>l.where(n)[1]-w.pos[1]);};
 hold(w,60,i=>({z:1,act:i===2}),draw);assert.equal(w.mode,'climb');
 for(const dir of [1,-1]){const y0=w.pos[1],span=N.map(()=>[9,-9]);let lo=9,hi=0,last=w.pos[1],up=0,n=dir>0?420:300;hold(w,n,{z:dir},()=>{const v=Math.abs(w.pos[1]-last)*60;last=w.pos[1];lo=Math.min(lo,v);hi=Math.max(hi,v);draw().forEach((y,i)=>{span[i][0]=Math.min(span[i][0],y);span[i][1]=Math.max(span[i][1],y);});});
  const mean=Math.abs(w.pos[1]-y0)/(n/60),pace=who.pace({dc:5});assert.ok(Math.abs(mean/pace-1)<.08,`media ${mean} de ${pace}`);assert.ok(hi/lo>1.8,'a tirones '+lo+' '+hi);for(const [i,[a,z]] of span.entries())assert.ok(z-a>.2*1.75*.8,`${N[i]} ${dir>0?'sube':'baja'} recorre ${z-a}`);}
});
