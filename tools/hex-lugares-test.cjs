'use strict';
// Sitios de interés sobre terreno real: se decide igual siempre, cabe, se llega caminando y se abre en el motor normal.
// node tools/hex-lugares-test.cjs [puntos=24] [semilla=7919] [clase, o '' para la que toque] [bosque]
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=path.resolve(__dirname,'../juego/mundo'),M=n=>require(path.join(dir,'fh-mundo-'+n+'.js')),data=n=>JSON.parse(fs.readFileSync(path.join(dir,'data',n))),base='http://localhost/eirden/',sha256=async b=>crypto.createHash('sha256').update(b).digest('hex');
const Hex=M('hex'),Session=M('hex-session'),Local=M('hex-local-calibration'),Resolver=M('hex-local-exploration'),Pop=M('atlas-settlement-population'),Escena=M('hex-escena'),Lugares=M('hex-lugares'),L=M('lugar'),Site=M('sitio'),Paso=M('paso');
const files=new Map();
async function fetchLocal(url,{headers={}}={}){const f=String(url).slice(base.length);if(!files.has(f))files.set(f,fs.readFileSync(path.join(dir,'data/worlds/eirden',f)));const b=files.get(f),r=headers.Range;if(r){const [,x,y]=r.match(/^bytes=(\d+)-(\d+)$/).map(Number);return new Response(b.subarray(x,y+1),{status:206,headers:{'Content-Length':y-x+1,'Content-Range':`bytes ${x}-${y}/${b.length}`}});}return new Response(b,{status:200,headers:{'Content-Length':b.length}});}
const schema=data('world_map.schema.json'),fish=data('fishing_fish.json'),catalogs={schema,settlements:data('settlements.json'),blacksmith:data('blacksmith.json'),fish,fishing:{...data('fishing_actions.json'),fish}},map=M('mapa').build(data('worlds/eirden/world_map.json'),schema);
const opts={map,catalogs,engine:M('simulacion'),travel:M('viaje'),hex:Hex,providerFactory:M('hex-proveedor'),carga:M('atlas-carga'),terrain:M('atlas-terreno'),baseUrl:base,fetch:fetchLocal,sha256,clock:{year:1492,month:1,day:1,minutes:480},market:{purse:0,bag:{}},persist:()=>true,Red:M('red')};
const calibration=Local.calibrate({worldId:'eirden',atlasVersion:'1',partitionVersion:'PROPOSED-local500-from-coarse-origin-v1',originMetric:[0,0],orientationRad:0,centerSpacingM:500,authorize:()=>true});
// misma casilla y semilla, mismo sitio; y el reparto sigue la tabla
for(const code of Object.keys(Lugares.ODDS)){const n={},N=4000;for(let i=0;i<N;i++){const p={seed:'s',q:i%80,r:-(i/80|0),code:+code},x=Lugares.roll(p);a.deepEqual(x,Lugares.roll(p));n[x.kind]=(n[x.kind]||0)+1;}for(const [k,v] of Object.entries(Lugares.ODDS[code]))a.ok(Math.abs((n[k]||0)/N*100-v)<3.5,code+k+n[k]);}
a.equal(Lugares.roll({seed:'s',q:1,r:1,code:0}).kind,null);
(async()=>{const want=Number(process.argv[2]||24),force=process.argv[4],h=await Session.open(opts);let seed=Number(process.argv[3]||7919);const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
const resolver=Resolver.create({getLiveHandle:()=>h,localCalibration:calibration,Local,woodsReachM:Escena.WOODS/2,sourceFactory:M('atlas-local-source'),sourceOptions:{baseUrl:base,fetch:fetchLocal,sha256},authorize:()=>true,resolvePolicy:q=>({kind:Pop.compose({hexId:q.localCell.localHexId,sites:q.officialRefs.map(r=>h.session.map.nodeById.get(r.id))}).siteCount?'settlement':'none',seed:7,hiddenHamletOutcomes:[]})});
let opened=0;const asked={},got={},ms={},blocked={};let woods=0;
try{while(opened<want){const x=2+rnd()*1530,y=2+rnd()*1018,tx=Math.round(x),ty=Math.round(y);await h.source.loadTiles([{tx:tx>>7,ty:ty>>7}]);{const k=h.source.sampler.getCellAtAtlas(tx,ty);if(!k?.land||process.argv[5]==='bosque'&&!k.forest)continue;}
const q=await resolver.inspectAtMetric({point:{worldId:'eirden',atlasVersion:'1',x:(x-80)*4687.5,z:(y-72)*4687.5}});if(!q.ok||process.argv[5]==='bosque'&&!Escena.wooded(q))continue;opened++;
const result={...q,previewOnly:false,spawn:q.previewPoint},c=Hex.metricToAxial(result.spawn[0],result.spawn[2]),cell={q:c.q,r:c.r},own=force||Lugares.roll({seed:'eirden',...cell,code:q.localFact.code}).kind||'nada';asked[own]=(asked[own]||0)+1;
const t0=performance.now(),spec=Lugares.place(result,{cell,kind:force}),t1=performance.now(),copy=opened%6===0&&JSON.stringify(spec),t2=performance.now(),place=L.place(spec),dt=performance.now()-t0-(t2-t1),kind=spec.lugar?.kind||'nada';if(process.env.DUMP){fs.writeFileSync(process.env.DUMP,JSON.stringify(spec));}
if(Escena.wooded(result))woods++;got[own+'>'+kind]=(got[own+'>'+kind]||0)+1;(ms[kind]??=[]).push(dt);if(!spec.lugar)continue;
if(copy)a.ok(JSON.stringify(Lugares.place(result,{cell,kind:force}))===copy,'la misma casilla cambió');
const [sx,sz]=spec.spawn,g=place.space.ground(sx,sz),f=place.space.floorAt(sx,sz,g.y+.2);a.ok(Math.abs(f.y-g.y)<=.15&&!Site.blocked(place.space,sx,sz,.3,g.y+.15,g.y+1.72),kind+' aparece encima de algo');
if(kind==='caserio'){a.equal(place.houses.length,10);a.ok(spec.people.length>=10);a.equal(place.doors.filter(d=>!d.room).length>=10,true);}else a.equal(spec.people.length,0);
if(kind==='estanque')a.equal(place.land.getWaterInfo(0,0).type,'lake');
if(kind==='cueva')a.ok(place.within(...spec.lugar.at,place.land.ground(...spec.lugar.at).y+.5)?.cave&&!place.within(sx,sz,g.y+.5));
// se llega caminando por el sendero, y en la cueva hasta el fondo
const w=Paso.walker(place.space,{...Paso.traits({height:1.72}),bound:place.bound},{at:[sx,g.y,sz],yaw:0});let ok=true;for(const p of [...spec.lugar.sendero.slice(1),...(spec.lugar.adentro||[])]){let n=0;for(;n<2400;n++){const dx=p[0]-w.pos[0],dz=p[1]-w.pos[2],d=Math.hypot(dx,dz);if(d<.7)break;w.step(1/60,{x:dx/d,z:dz/d,run:false,act:false});}if(n===2400){ok=false;(blocked[kind]??=[]).push([q.localCell.localHexId,[...w.pos].map(v=>+v.toFixed(1)),p.map(v=>+v.toFixed(1))]);break;}}
}
const med=v=>{v.sort((p,q)=>p-q);return [v[v.length>>1],v.at(-1)].map(Math.round);};console.log(JSON.stringify({opened,woods,asked,got,ms:Object.fromEntries(Object.entries(ms).map(([k,v])=>[k,med(v)])),blocked}));a.deepEqual(blocked,{},'hay sitios a los que no se llega');
}finally{h.dispose();}})().catch(e=>{console.error(e);process.exitCode=1;});
