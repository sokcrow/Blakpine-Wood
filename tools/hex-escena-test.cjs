'use strict';
// El HEX como lugar del motor normal: terreno idéntico al certificado, cuerpo apoyado y clima propio.
// node tools/hex-escena-test.cjs [puntos=12] [semilla=12345]
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=path.resolve(__dirname,'../juego/mundo'),M=n=>require(path.join(dir,'fh-mundo-'+n+'.js')),data=n=>JSON.parse(fs.readFileSync(path.join(dir,'data',n))),base='http://localhost/eirden/',sha256=async b=>crypto.createHash('sha256').update(b).digest('hex');
const Hex=M('hex'),Session=M('hex-session'),Local=M('hex-local-calibration'),Resolver=M('hex-local-exploration'),Pop=M('atlas-settlement-population'),Escena=M('hex-escena'),L=M('lugar'),Site=M('sitio'),Paso=M('paso');
const files=new Map();
async function fetchLocal(url,{headers={}}={}){const f=String(url).slice(base.length);if(!files.has(f))files.set(f,fs.readFileSync(path.join(dir,'data/worlds/eirden',f)));const b=files.get(f),r=headers.Range;if(r){const [,x,y]=r.match(/^bytes=(\d+)-(\d+)$/).map(Number);return new Response(b.subarray(x,y+1),{status:206,headers:{'Content-Length':y-x+1,'Content-Range':`bytes ${x}-${y}/${b.length}`}});}return new Response(b,{status:200,headers:{'Content-Length':b.length}});}
const schema=data('world_map.schema.json'),fish=data('fishing_fish.json'),catalogs={schema,settlements:data('settlements.json'),blacksmith:data('blacksmith.json'),fish,fishing:{...data('fishing_actions.json'),fish}},map=M('mapa').build(data('worlds/eirden/world_map.json'),schema);
const opts={map,catalogs,engine:M('simulacion'),travel:M('viaje'),hex:Hex,providerFactory:M('hex-proveedor'),carga:M('atlas-carga'),terrain:M('atlas-terreno'),baseUrl:base,fetch:fetchLocal,sha256,clock:{year:1492,month:1,day:1,minutes:480},market:{purse:0,bag:{}},persist:()=>true,Red:M('red')};
const calibration=Local.calibrate({worldId:'eirden',atlasVersion:'1',partitionVersion:'PROPOSED-local500-from-coarse-origin-v1',originMetric:[0,0],orientationRad:0,centerSpacingM:500,authorize:()=>true});
// climas
a.deepEqual([{code:1,temperatureC:-4},{code:5,temperatureC:12},{code:4,temperatureC:26},{code:8,temperatureC:10}].map(f=>{const c=Escena.climate(f);return [c.zone,c.snow];}),[['nieve',.72],['templado',0],['calor',0],['templado',0]]);
{const s=Escena.sky({snow:.72,wet:1,kind:'auto',clock:{minutes:1}},{year:1492,month:1,day:1,minutes:480},{code:5,temperatureC:12});a.equal(s.snow,0);a.equal(s.wet,0);a.equal(s.clock.minutes,480);a.equal(s.kind,'auto');}
(async()=>{const want=Number(process.argv[2]||12),h=await Session.open(opts);let seed=Number(process.argv[3]||12345);const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff;
const resolver=Resolver.create({getLiveHandle:()=>h,localCalibration:calibration,Local,woodsReachM:Escena.WOODS/2,sourceFactory:M('atlas-local-source'),sourceOptions:{baseUrl:base,fetch:fetchLocal,sha256},authorize:()=>true,resolvePolicy:q=>({kind:Pop.compose({hexId:q.localCell.localHexId,sites:q.officialRefs.map(r=>h.session.map.nodeById.get(r.id))}).siteCount?'settlement':'none',seed:7,hiddenHamletOutcomes:[]})});
let land=0,opened=0,shifted=0,samples=0;const codes={},closed={},ms=[],forests=[];
try{while(land<want){const x=2+rnd()*1530,y=2+rnd()*1018,tx=Math.round(x),ty=Math.round(y);await h.source.loadTiles([{tx:tx>>7,ty:ty>>7}]);if(!h.source.sampler.getCellAtAtlas(tx,ty)?.land)continue;land++;
const q=await resolver.inspectAtMetric({point:{worldId:'eirden',atlasVersion:'1',x:(x-80)*4687.5,z:(y-72)*4687.5}});if(!q.ok){const k=q.sourceReason||q.reason;closed[k]=(closed[k]||0)+1;continue;}
a.throws(()=>Escena.place(q)); // una inspección nunca abre escena
const spawn=q.previewPoint,t0=performance.now(),spec=Escena.place({...q,previewOnly:false,spawn}),place=L.place(spec);ms.push(performance.now()-t0);
const [ox,oz]=spec.hexOrigin;if(oz!==q.grid.ref.center[1])shifted++;
// cada altura y pintura coincide con el sector certificado
for(const t of q.grid.tiles){const cx=t.owner.center[0]-ox,cz=t.owner.center[1]-oz;for(let j=0;j<129;j+=8)for(let i=0;i<129;i+=8){const px=cx-64+i,pz=cz-64+j,H=spec.land.size/2;if(Math.abs(px)>H||Math.abs(pz)>H)continue;const u=px+H,v=pz+H;if(!Number.isInteger(u)||!Number.isInteger(v))continue;a.ok(Object.is(place.land.Y[v*place.land.n+u],t.land.Y[j*129+i]),'altura distinta');a.equal(place.land.tone[v*place.land.n+u],t.land.tone[j*129+i]);samples++;}}
const [sx,sz]=spec.spawn,g=place.space.ground(sx,sz),f=place.space.floorAt(sx,sz,g.y+.2);
a.ok(Math.abs(sx+ox-spawn[0])<1e-6&&Math.abs(sz+oz-spawn[2])<1e-6);a.ok(Math.abs(g.y-spawn[1])<1e-3,'suelo '+g.y+' '+spawn[1]);a.ok(Math.max(Math.abs(sx),Math.abs(sz))<place.bound);a.ok(Math.abs(f.y-g.y)<=.15&&!Site.blocked(place.space,sx,sz,.3,g.y+.15,g.y+1.72));
{const all=q.placements.reduce((n,p)=>n+p.things.length,0);a.ok(spec.things.length<=all&&(all===0||spec.things.length>50),'plantas '+spec.things.length+'/'+all);if(all)forests.push({trees:spec.things.length,ms:Math.round(ms.at(-1))});}a.equal(spec.people.length,0);
if(opened%10===0){const w=Paso.walker(place.space,{...Paso.traits({height:1.72}),bound:place.bound},{at:[sx,g.y,sz],yaw:0});for(let i=0;i<120;i++)w.step(1/60,{x:0,z:Math.sign(-sz)||1,run:false,act:false});a.ok(Math.hypot(w.pos[0]-sx,w.pos[2]-sz)>1,'no camina');}
opened++;const c=q.localFact.code;codes[c]=(codes[c]||0)+1;}
ms.sort((p,q)=>p-q);a.ok(opened>0&&samples>0);console.log(JSON.stringify({ok:true,land,opened,closed,codes,forests,shifted,samples,placeMs:{median:Math.round(ms[ms.length>>1]),max:Math.round(ms.at(-1))}}));
}finally{h.dispose();}})().catch(e=>{console.error(e);process.exitCode=1;});
