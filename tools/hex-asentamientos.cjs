'use strict';
// Cuántas casillas del mapa de viaje ocupa cada sitio de Eirden, siempre pegadas y en tierra.
// La villa, el puerto y la fortaleza ocupan la suya. node tools/hex-asentamientos.cjs [--check]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=path.resolve(__dirname,'../juego/mundo'),out=path.join(dir,'data/worlds/eirden/settlement_cells.json'),M=n=>require(path.join(dir,'fh-mundo-'+n+'.js')),Hex=M('hex');
const SPACES={pueblo:2,ciudad_chica:3,ciudad_grande:5,metropolis:7};
// Ciudades: hasta 7,999 habitantes o sin dato, chica; hasta 19,999, grande; más, metrópolis.
const sizeOf=n=>n.type==='pueblo'?'pueblo':n.type!=='ciudad'?null:n.population>=20000?'metropolis':n.population>=8000?'ciudad_grande':'ciudad_chica';
async function build(){const world=JSON.parse(fs.readFileSync(path.join(dir,'data/worlds/eirden/world_map.json'))),file=path.join(dir,'data/worlds/eirden/'),manifest=JSON.parse(fs.readFileSync(path.join(file,'terrain_manifest.json')));
const local=async(url,{headers={}}={})=>{const b=fs.readFileSync(path.join(file,String(url).split('/').pop())),r=headers.Range?.match(/^bytes=(\d+)-(\d+)$/);return r?new Response(b.subarray(+r[1],+r[2]+1),{status:206,headers:{'Content-Length':r[2]-r[1]+1,'Content-Range':`bytes ${r[1]}-${r[2]}/${b.length}`}}):new Response(b,{status:200,headers:{'Content-Length':b.length}});};
const source=await M('atlas-carga').open({baseUrl:'http://localhost/eirden/',terrain:M('atlas-terreno'),sha256:async b=>crypto.createHash('sha256').update(b).digest('hex'),fetch:local});
const key=c=>c.q+','+c.r,at=n=>Hex.metricToAxial((n.x-80)*4687.5,(n.y-72)*4687.5),rows=world.nodes.filter(n=>n.type!=='posta'),taken=new Map(rows.map(n=>[key(at(n)),n.id])),sites={};
const dry=async c=>{const p=Hex.axialToMetric(c.q,c.r),x=Math.round(p.x/4687.5+80),y=Math.round(p.z/4687.5+72);if(x<0||y<0||x>=manifest.width||y>=manifest.height)return false;await source.loadTiles([{tx:x>>7,ty:y>>7}]);const s=source.sampler.getCellAtAtlas(x,y);return !!s?.land&&!(s.lake>0);};
for(const n of rows.filter(sizeOf).sort((a,b)=>SPACES[sizeOf(b)]-SPACES[sizeOf(a)]||(a.id<b.id?-1:1))){const size=sizeOf(n),c0=at(n),own=[c0],mine=new Set([key(c0)]);
while(own.length<SPACES[size]){let best=null;for(const c of own)for(const q of Hex.neighbors(c.q,c.r)){const k=key(q);if(mine.has(k)||taken.has(k)||!await dry(q))continue;const touch=Hex.neighbors(q.q,q.r).filter(v=>mine.has(key(v))).length,p=Hex.axialToMetric(q.q,q.r),d=Math.hypot(p.x-(n.x-80)*4687.5,p.z-(n.y-72)*4687.5),score=Hex.hexDistance(c0,q)*10-touch*2+d/1e5;if(!best||score<best.score||score===best.score&&k<best.k)best={q,k,score};}
if(!best)break;own.push(best.q);mine.add(best.k);taken.set(best.k,n.id);}
sites[n.id]={size,cells:own.map(c=>[c.q,c.r])};}
source.dispose?.();return {version:1,worldId:'eirden',spaces:{villa:1,...SPACES},sites};}
module.exports={build,SPACES,sizeOf};
if(require.main===module)build().then(v=>{const text=JSON.stringify(v)+'\n';if(process.argv.includes('--check')){if(fs.readFileSync(out,'utf8')!==text)throw Error('settlement_cells.json no corresponde al mapa');}else fs.writeFileSync(out,text);const n={};for(const s of Object.values(v.sites))(n[s.size]??=[]).push(s.cells.length);console.log(JSON.stringify(n));}).catch(e=>{console.error(e);process.exitCode=1;});
