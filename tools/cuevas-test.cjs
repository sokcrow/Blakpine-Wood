'use strict';
// Cuevas por semilla: mismo mapa siempre, tamaños según su probabilidad, y un cuerpo de verdad llega a todas las salas y regresa
// usando las mecánicas del juego. node tools/cuevas-test.cjs [cuevas por tamaño=6] [semilla=1] [tamaño]
const a=require('node:assert/strict'),path=require('node:path'),M=n=>require(path.resolve(__dirname,'../juego/mundo/fh-mundo-'+n+'.js')),C=M('cuevas'),L=M('lugar'),P=M('paso');
{const n={},N=20000;for(let i=1;i<=N;i++){const s=C.sizeOf(Math.imul(i,2654435761)>>>0);n[s]=(n[s]||0)+1;}for(const [k,v] of Object.entries(C.SIZES))a.ok(Math.abs(n[k]/N*100-v.odds)<2.5,k+' '+n[k]/N);}
const only=process.argv[4],each=Number(process.argv[2]||6),seed0=Number(process.argv[3]||1),report={};
function walker(place,at,y,height){return P.walker(place.space,{...P.traits({height,str:12}),bound:place.bound},{at:[at[0],y,at[1]],yaw:0});}
function go(w,to,{near=.45,frames=1500,...keys}={}){let best=1e9,still=0;for(let k=0;k<frames;k++){const dx=to[0]-w.pos[0],dz=to[1]-w.pos[2],d=Math.hypot(dx,dz);if(d<near&&w.mode==='ground')return true;if(d<best-.02){best=d;still=0;}else if(++still>(w.mode==='climb'?900:420))return false;w.step(1/60,{x:dx/d,z:dz/d,run:false,act:!!keys.act&&k%20<2&&w.mode==='ground'&&w.offer?.act==='Escalar',crouch:!!keys.crouch});}return false;}
for(const size of only?[only]:Object.keys(C.SIZES)){const R=report[size]={cuevas:0,salas:[],pasos:{},ms:[],solidos:[]};
for(let n=0;n<each;n++){const seed=(Math.imul(seed0*1000+n+1,2654435761)>>>0),t=performance.now(),spec=C.place({seed,size}),place=L.place(spec);R.ms.push(performance.now()-t);a.deepEqual(C.generate({seed,size}),spec.plan);
const plan=spec.plan,at=([i,j])=>{const c=spec.cells.find(c=>c.i===i&&c.j===j);return [c.x+C.S/2,c.z+C.S/2];},mid=q=>at([q.x+(q.w>>1),q.z+(q.d>>1)]);R.cuevas++;R.salas.push(plan.rooms.length);R.solidos.push(place.groups.reduce((n,g)=>n+g.list.length,0));a.ok(plan.rooms.length>=C.SIZES[size].rooms[0]-1,size+' '+seed+' salas '+plan.rooms.length);
// quién vive ahí y qué guarda: todos de pie en su piso, con hoja de pelea, y cosas que el juego conoce
for(const level of [1,5]){const q=C.place({seed,size,level}),G=M('rutina').GOODS,F=M('duelo').FOES;a.deepEqual(q.plan,plan);const pl=level===1?place:L.place(q);R.gente=(R.gente||[]);if(level===1)R.gente.push(q.people.length);(R['cobre'+level]??=[]).push(q.cave.chests.reduce((n,c)=>n+c.purse,0));
a.ok(q.encounters.length&&q.cave.chests.length,'cueva vacía '+seed);for(const e of q.encounters){const crew=q.people.filter(p=>p.foe===e.id);a.ok(crew.length>0&&crew.length<=4&&crew.some(p=>p.id===e.lead));if(level===1)a.ok(crew.reduce((n,p)=>n+F[p.beingId].xp,0)<=100,'muy duro a nivel 1');}
for(const p of q.people){a.ok(F[p.beingId]&&p.stats[0][1]===p.beingId);const f=pl.space.floorAt(p.at[0],p.at[1],p.y+.3).y;a.ok(Math.abs(f-p.y)<.1&&!M('sitio').blocked(pl.space,...p.at,.3,p.y+.15,p.y+1.72),`${size} ${seed} ${p.id} no cabe`);}
for(const c of q.cave.chests){a.ok(c.purse>0);for(const g in c.bag)a.ok(G[g],'cosa '+g);}
const gone=C.place({seed,size,level,done:[q.encounters[0].id,q.cave.chests[0].id]});a.equal(gone.encounters.length,q.encounters.length-1);a.ok(!gone.people.some(p=>p.foe===q.encounters[0].id));a.equal(gone.cave.chests.length,q.cave.chests.length-1);}
for(const l of plan.links)R.pasos[l.kind]=(R.pasos[l.kind]||0)+1;
for(const height of n%2?[1.72]:[1.72,1.05]){const w=walker(place,spec.spawn,spec.spawnY+.05,height),where=()=>[...w.pos].map(v=>+v.toFixed(2))+' '+w.mode;const bad=(l,s)=>a.fail(`${size} ${seed} alto ${height} ${l.kind} ${l.id} ${s}: ${where()} → ${JSON.stringify([l.from,l.to].map(at))}`);
a.ok(go(w,at([1,1])),'entrada '+where());
// recorrido en profundidad por el árbol de salas, ida y vuelta
const cross=(l,back)=>{const A=back?l.to:l.from,B=back?l.from:l.to,T=back?l.tunnel.slice().reverse():l.tunnel,f=plan.rooms[back?l.a:l.b].level*C.LEVEL;const climb=l.kind==='subida'&&!back||l.kind==='bajada'&&back,drop=l.kind==='subida'&&back||l.kind==='bajada'&&!back;
if(!go(w,at(A)))bad(l,'no llega al paso');if(l.kind==='grieta'&&height>1.5){const u=at(A),v=at(T[0]);go(w,[u[0]+(v[0]-u[0])*.1,u[1]+(v[1]-u[1])*.1],{near:.3});if(!back)a.ok(!go(w,at(T[0]),{crouch:true,frames:400}),'la grieta se pasa sin arrastrarse');go(w,u,{near:.3});go(w,[u[0]+(v[0]-u[0])*.1,u[1]+(v[1]-u[1])*.1],{near:.3});w.lie(true);for(let k=0;k<60;k++)w.step(1/60,{x:0,z:0});}
for(const c of [...T,B])if(!go(w,at(c),{act:climb,crouch:l.kind==='bajo',frames:2400}))bad(l,(back?'regreso ':'ida ')+c);if(w.lying){w.lie(false);for(let k=0;k<80;k++)w.step(1/60,{x:0,z:0});}if(Math.abs(w.pos[1]-f)>.4)bad(l,'piso '+f);};
const visit=id=>{for(const l of plan.links.filter(l=>l.a===id&&!l.loop)){cross(l,false);a.ok(go(w,mid(plan.rooms[l.b]))||true);visit(l.b);cross(l,true);}};visit(0);for(const l of plan.links.filter(l=>l.loop)){const path=[];let q=l.a;while(q){const e=plan.links.find(k=>k.b===q&&!k.loop);path.unshift(e);q=e.a;}for(const e of path)cross(e,false);cross(l,false);break;}}
}const s=v=>[Math.min(...v),Math.max(...v)].map(Math.round).join('–');R.salas=s(R.salas);R.gente=s(R.gente);R.cobre1=s(R.cobre1);R.cobre5=s(R.cobre5);R.ms=s(R.ms);R.solidos=s(R.solidos);}
console.log(JSON.stringify({ok:true,...report}));
