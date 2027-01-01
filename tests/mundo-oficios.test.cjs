'use strict';
// Objetos pintados, herramientas y oficios: que cada pieza esté sana, que cada tarea tenga con qué, y que en una pelea valgan lo que manda la regla de la casa.
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../juego/mundo/fh-mundo-cosas.js'),J=require('../juego/mundo/fh-mundo-forja.js'),O=require('../juego/mundo/fh-mundo-oficios.js'),L=require('../juego/mundo/fh-mundo-lugar.js'),Villa=require('../juego/mundo/fh-mundo-villa.js'),Campo=require('../juego/mundo/fh-mundo-campo.js'),T=require('../juego/mundo/fh-mundo-rutina.js'),R=require('../juego/mundo/fh-mundo-ruta.js'),M=require('../juego/mundo/fh-mundo-paso.js'),B=require('../juego/mundo/fh-mundo-vida.js');
const sound=(list,name)=>{assert(list.length,name);let tris=0;for(const s of list){assert(s.lo.every(Number.isFinite)&&s.hi.every(Number.isFinite),name);s.faces.forEach((f,i)=>{tris+=f.length-2;assert(f.flat().every(Number.isFinite),name);const n=s.planes[i];assert(Math.abs(Math.hypot(n[0],n[1],n[2])-1)<1e-3,name+': normal');if(!s.uv)return;assert.equal(s.uv[i].length,f.length,name);assert(s.uv[i].every(v=>v.every(x=>x>=0&&x<=1)),name+': pintura');const c=v=>[Math.floor(v[0]*C.COLS),Math.floor(v[1]*C.ROWS)].join();assert(s.uv[i].every(v=>c(v)===c(s.uv[i][0])),name+': una cara no puede pisar dos cuadros de la lámina');});}return tris;};
let villa;const city=()=>villa||=L.place(Villa.spec||Villa);
test('cada objeto y cada mercancía son piezas sanas, con su pintura dentro de un solo cuadro y pocas caras',()=>{for(const k in C.things){const l=C.things[k]({x:3,z:-2,y:1,yaw:.4});assert(sound(l,k)<700,k);}for(const k in C.SHELF)for(const g of C.SHELF[k])assert(sound(C.goods(g),g)<420,g);for(const t of['cerrado','abierto','agua','manzanas','monedas'])sound(C.barrel(.36,.95,t),t);});
test('lo grande trae con qué chocar; lo chico y lo blando no estorba el paso',()=>{for(const k in C.things)assert.equal(C.things[k]({x:0,z:0,y:0}).some(s=>!s.ghost),!C.LOOSE.includes(k),k);});
test('el lugar escoge siempre la misma variante de barril y de caja en el mismo sitio',()=>{const n=k=>JSON.stringify(C.things[k]({x:4.2,z:7,y:0}).map(s=>s.faces.length));for(const k of['barrel','crate','costal'])assert.equal(n(k),n(k));});
test('las herramientas están esculpidas: filos con bisel, varias piezas, y el mango cruza el puño',()=>{for(const id in J.MAKE){const l=J.tool(id),t=sound(l,id);assert(t<1300,id+' '+t);if(!['trapo','hoja','regadera','jarra'].includes(id)){assert(t>300,id+' '+t);assert(Math.min(...l.map(s=>s.lo[1]))<-.05,id);}}});
test('cada herramienta dice cómo se lleva y cada trabajo pide una que existe',()=>{for(const id in O.TOOLS){assert(O.CARRY[O.TOOLS[id].carry],id);assert(O.TOOLS[id].name&&O.TOOLS[id].use,id);}for(const k in O.MOVES){const m=O.MOVES[k];if(m.tool)assert(O.TOOLS[m.tool],k);if(m.tool2)assert(O.TOOLS[m.tool2],k);}for(const id in O.JOBS){const j=O.JOBS[id];assert.equal(O.toolOf(j.work),id);for(const g of j.gives||[])assert(T.GOODS[g[0]],id+' da algo que el mercado no conoce');}});
test('los movimientos no dan saltos: ni entre un instante y otro, ni al dar la vuelta',()=>{for(const k in O.MOVES){const m=O.MOVES[k],n=Math.ceil(m.T*60);let was=m.at(0,0);for(let i=1;i<=(m.once?n-1:n);i++){const r=m.at(i%n/n,i/60);for(const v of['p','d','e'])assert(r[v].every(Number.isFinite),k);const d=Math.hypot(...r.p.map((v,j)=>v-was.p[j]));assert(d<.09,`${k}: la mano brinca ${d.toFixed(3)} en el instante ${(i/n).toFixed(2)}`);assert(Math.abs(Math.hypot(...r.d)-1)<1e-6,k);was=r;}}});
test('en una pelea: improvisada 1d4 sin competencia; hoz, martillo y hacha son armas del manual; un trapo no es nada',()=>{assert.deepEqual([O.weapon('azada').dice,O.weapon('azada').improvised],['1d4',true]);assert.deepEqual([O.weapon('cana').dice,O.weapon('pala').dice,O.weapon('horca').dice],['1d4','1d4','1d4']);assert.deepEqual(['hoz','martillo','hacha'].map(k=>[O.weapon(k).dice,O.weapon(k).improvised]),[['1d4',false],['1d4',false],['1d6',false]]);assert.equal(O.weapon('trapo'),null);
  const o={roll:()=>11,die:n=>n,str:2,prof:3,ac:15},a=O.attack('azada',o),b=O.attack('hacha',o);assert.deepEqual([a.total,a.hit,a.damage],[13,false,0]);assert.deepEqual([b.total,b.hit,b.damage],[16,true,8]);assert.equal(O.attack('azada',{...o,roll:()=>20}).damage,10);assert.equal(O.attack('hacha',{...o,roll:()=>1,ac:1}).hit,false);});
test('las perchas ofrecen herramientas que existen y cada una es pieza aparte, para que se note cuando falta',()=>{for(const p of[city(),L.place(Campo.spec||Campo)]){assert(p.racks.length);for(const r of p.racks)for(const id of r.holds){assert(O.TOOLS[id],id);assert(p.groups.some(g=>g.id===r.id+':'+id&&g.list.length),id);}}});
test('para trabajar hace falta el sitio: caña con agua, azada con surcos, hacha con tocón, martillo con yunque',()=>{const p=city(),at=(x,z,y=0)=>[x,p.space.floorAt(x,z,y+1).y,z],look=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[2]);const pier=at(-30.5,48.4);assert(O.site(p,pier,0,'agua'));assert.equal(O.site(p,pier,Math.PI,'agua'),null);assert(O.site(p,at(-15,68.7),Math.PI,'surcos'));assert.equal(O.site(p,at(0,-20),0,'surcos'),null);const s=at(4.2,73.55);assert(O.site(p,s,look(s,[4.2,72.6]),'lena'));assert.equal(O.site(p,s,0,'lena'),null);const f=at(14.06,-9.5);assert(O.site(p,f,Math.PI/2,'yunque'));assert(O.site(p,at(-12.6,63.7),-1.6,'pasto'));});
test('cada tarea de la ciudad tiene sitio donde pararse, y se llega de una a otra andando',()=>{const p=city(),who=M.traits({str:10,dex:10,height:1.8}),m=R.map(p.space,who),w=M.walker(p.space,who,{at:[0,-47],yaw:0});for(const k in p.spec.tasks){const spots=[...new Set(p.spec.tasks[k].map(t=>t[0]))];for(const n of spots){const s=p.spots[n];assert(s,n+' no existe');const k=[[0,0],[.15,0],[-.15,0],[0,.15],[0,-.15]].some(([a,b])=>m.stand(s.at[0]+a,s.y,s.at[1]+b)===1);assert(k,n+': no cabe nadie');}for(const [,work] of p.spec.tasks[k])assert(O.MOVES[work]||['reza','cuida','ofrece','limpia'].includes(work),work);}
  for(const [a,b] of[['campo.a','campo.siega'],['campo.b','campo.heno'],['campo.heno','campo.lena'],['fragua','fragua.rueda'],['descarga','descarga.b'],['panaderia.horno','panaderia.mesa'],['pozo','pozo.vasija']]){const A=p.spots[a],Z=p.spots[b],t=R.pilot(w,m,{hands:true,keys:()=>true});w.put([A.at[0],A.y,A.at[1]]);t.go([Z.at[0],Z.at[1],Z.y],{near:.3,most:60000});let i=0;for(;i<60*60&&!['llego','cerca','fallo'].includes(t.state);i++)w.step(1/60,t.drive(1/60,Infinity));assert.equal(t.state,'llego',`${a} → ${b}: ${t.state} en ${w.pos.map(v=>v.toFixed(1))}`);}});

test('la escoba toca el suelo en la pasada, vuelve en alto y mantiene parejo el borde', () => {
  const move = O.MOVES.barre, tip = O.TOOLS.escoba.tip[1];
  const y = u => {
    const {p, d, e, s} = move.at(u);
    assert.ok(Math.abs(e[1]) < .001 && Math.abs(e[0]*d[0]+e[2]*d[2]) < .001);
    return 1.7*p[1] + (tip-s)*d[1];
  };
  for (let i=0;i<=50;i++) assert.ok(Math.abs(y(i/100)) < .025);
  assert.ok(y(.77) > .07);
  assert.ok(Math.abs(y(1)-y(0)) < .001);
});

test('interacción frente al jugador, con distancia, desnivel y paredes', () => {
  const {interaction} = require('../juego/mundo/fh-mundo-faena.js');
  const F = require('../juego/mundo/fh-mundo-forma.js');
  const space = F.space({ground:()=>({y:0,n:[0,1,0]})}), me = {pos:[0,0,0],yaw:0,height:1.7};
  const can = (at, person=true) => Number.isFinite(interaction(space,me,at,person));
  assert.ok(can([0,0,3]) && can([0,0,2.5],false));
  assert.ok(!can([0,0,3.1]) && !can([0,0,2.6],false));
  assert.ok(!can([0,0,-2]) && !can([0,2,1]));
  space.add([F.box(0,0,1,3,3,.2)]);
  assert.ok(!can([0,0,2]) && !can([0,0,2],false));
});

test('cada oficio se hace con todo el cuerpo: el tronco y la cadera acompañan, y el tronco arranca antes que la mano', () => {
  for (const k in O.MOVES) {
    const m = O.MOVES[k], n = 240, R = Array.from({length: n}, (_, i) => m.at(i / n, i / n * m.T, m.tool)), span = f => Math.max(...R.map(f)) - Math.min(...R.map(f));
    for (const r of R) for (const v of ['lean', 'twist', 'dip', 'side']) assert(Number.isFinite(r[v] || 0), `${k}: ${v}`);
    assert(span(r => r.lean || 0) + span(r => r.twist || 0) > .03, k + ': el tronco no se mueve');
    assert(span(r => r.side || 0) + span(r => r.advance || 0) > .004, k + ': el peso no cambia de pie');
    // Tampoco hay brincos del cuerpo entre un cuadro y otro, ni al dar la vuelta.
    for (let i = m.once ? 1 : 0; i < n; i++) { const a = R[(i + n - 1) % n], b = R[i], t = m.T / n; for (const [v, top] of [['lean', 6.5], ['twist', 7], ['dip', 1.2], ['side', 1]]) assert(Math.abs((b[v] || 0) - (a[v] || 0)) / t < top, `${k}: ${v} brinca en ${(i / n).toFixed(2)}`); }
  }
  for (const k of ['cava', 'pica', 'forja']) {
    const m = O.MOVES[k], top = f => { let b = 0, at = 0; for (let i = 0; i < 400; i++) { const v = f(m.at(i / 400, 0, m.tool)); if (v > b || !i) { b = v; at = i / 400; } } return at; };
    assert(top(r => -r.lean) < top(r => r.p[1]), k + ': el tronco debe bajar antes que las manos');
  }
});

test('pala, azada y hacha se usan como en la vida real', () => {
  const met = (k, u) => { const m = O.MOVES[k], t = O.TOOLS[m.tool].tip, r = m.at(u), at = y => r.p.map((v, i) => v * 1.7 + r.d[i] * (y - r.s)); return {r, tip: at(t[1]).map((v, i) => v + r.e[i] * t[2]), main: at(r.s), other: at(r.s + r.l)}; };
  const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  // Pala: manos separadas, el pie sobre la hoja mientras entra, palanca con el puño abajo y la tierra sale a un lado con los pies girados.
  for (let u = 0; u < 1; u += .02) assert.ok(dist(met('palea', u).main, met('palea', u).other) > .34, 'las manos de la pala van separadas');
  const foot = met('palea', .2), pry = met('palea', .46), toss = met('palea', .76); assert.ok(foot.tip[1] < -.08 && foot.r.feet.R[1] * 1.7 > .1, 'el pie empuja la hoja'); assert.ok(met('palea', .28).tip[1] < -.2, 'la hoja entra en la tierra');
  assert.ok(pry.other[1] < foot.other[1] - .12, 'el puño baja para hacer palanca'); assert.ok(pry.r.dip * 1.7 > .15 && pry.r.lean > .7, 'se agacha con las piernas'); assert.ok(toss.tip[0] > .5 && toss.r.turn > .6 && toss.r.feet.L[3] > .7, 'gira el cuerpo entero para tirarla');
  // Azada: no pasa de la cabeza, cae delante de los pies y se jala hacia el cuerpo por el suelo.
  let high = 0; for (let u = 0; u < 1; u += .01) high = Math.max(high, met('cava', u).tip[1]); assert.ok(high > 1.1 && high < 1.65, 'la azada sube al pecho ' + high);
  const hit = met('cava', .505), drag = met('cava', .9); assert.ok(hit.tip[1] < 0 && hit.tip[2] > hit.r.feet.L[2] * 1.7 + .3); assert.ok(drag.tip[1] > -.06 && drag.tip[1] < .02 && drag.tip[2] < hit.tip[2] - .1, 'jala la tierra');
  // Hacha: la mano corre por el mango, sube sobre la cabeza y al pegar las dos van juntas, el mango a nivel y las rodillas dobladas.
  const grab = met('lena', .33), top = met('lena', .63), chop = met('lena', O.MOVES.lena.hit + .01); assert.ok(dist(grab.main, grab.other) > .45); assert.ok(top.tip[1] > 2 && top.tip[2] < 0); assert.ok(dist(chop.main, chop.other) < .15 && Math.abs(chop.r.d[1]) < .15 && chop.r.dip * 1.7 > .1); assert.ok(chop.tip[1] > .5 && chop.tip[1] < .75 && Math.abs(chop.tip[2] - .97) < .1, 'pega en el tronco');
});

test('ninguna herramienta se carga igual que otra', () => {
  const ids = Object.keys(O.CARRY).filter(k => O.TOOLS[k]), R = ids.map(k => O.CARRY[k]()); assert.ok(ids.length >= 20);
  for (let i = 0; i < ids.length; i++) for (let j = 0; j < i; j++) { const a = R[i], b = R[j], turn = Math.acos(Math.max(-1, Math.min(1, a.d.reduce((t, v, n) => t + v * b.d[n], 0)))) * 57.3, move = Math.hypot(...a.p.map((v, n) => (v - b.p[n]) * 170)), two = (a.l !== undefined || !!a.q) !== (b.l !== undefined || !!b.q); assert.ok(turn > 12 || move > 3 || two, ids[i] + ' y ' + ids[j] + ' se cargan igual'); }
});
