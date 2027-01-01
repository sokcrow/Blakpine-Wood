'use strict';
// Pure measurement ONLY; host supplies authenticated seen/visited cell IDs in future.
// Never accepts loaded chunks as evidence and never emits settlement data.
const radius=500/Math.sqrt(3),areaM2=250000*Math.sqrt(3)/2,step=10;
const polygon=[[0,-radius],[250,-radius/2],[250,radius/2],[0,radius],[-250,radius/2],[-250,-radius/2]];
function clip(poly,k,v,sign){if(!poly.length)return [];const out=[];let a=poly.at(-1);for(const b of poly){const A=(a[k]-v)*sign,B=(b[k]-v)*sign;if((A>=0)!==(B>=0)){const t=A/(A-B);out.push(a.map((u,i)=>u+(b[i]-u)*t));}if(B>=0)out.push(b);a=b;}return out;}
const area=p=>Math.abs(p.reduce((n,a,i)=>n+a[0]*p[(i+1)%p.length][1]-a[1]*p[(i+1)%p.length][0],0))/2;
const cells=new Map();
for(let i=-25;i<25;i++)for(let j=-29;j<29;j++){const x=i*step,z=j*step;const p=clip(clip(clip(clip(polygon,0,x,1),0,x+step,-1),1,z,1),1,z+step,-1);const w=p.length>=3?area(p):0;if(w>1e-8)cells.set(i+':'+j,w);}
function measure(seenIdsByPartyMember){
 if(!Array.isArray(seenIdsByPartyMember)||seenIdsByPartyMember.some(a=>!Array.isArray(a)))throw Error('expected per-member seen/visited cell IDs');
 const unique=new Set();for(const ids of seenIdsByPartyMember)for(const id of ids){if(typeof id!=='string'||!cells.has(id))throw Error('invalid cell ID');unique.add(id);}
 let coveredM2=0;for(const id of [...unique].sort())coveredM2+=cells.get(id);
 const all=unique.size===cells.size;return Object.freeze({cellCount:unique.size,totalCellCount:cells.size,coveredM2:all?areaM2:coveredM2,areaM2,percent:all?100:Math.min(100,coveredM2/areaM2*100)});
}
module.exports={measure,cellWeights:()=>new Map(cells),areaM2,step};
if(require.main===module){const a=require('node:assert/strict'),ids=[...cells.keys()],sum=[...cells.values()].reduce((n,v)=>n+v,0),full=ids.find(i=>Math.abs(cells.get(i)-100)<1e-8),edge=ids.find(i=>cells.get(i)<99.9);a.ok(Math.abs(sum-areaM2)<1e-6);a.equal(measure([]).percent,0);a.equal(measure([ids]).percent,100);a.deepEqual(measure([[full,edge,full],[edge]]),measure([[full,edge]]));a.ok(measure([[full,edge]]).coveredM2<200);a.throws(()=>measure([['loaded-owner-1']]));a.throws(()=>measure([[{}]]));let selected=[],w=0;for(const id of ids){if(w>=areaM2*.2)break;selected.push(id);w+=cells.get(id);}const twenty=measure([selected.slice(0,150),selected.slice(100)]);a.ok(twenty.percent>=20&&twenty.percent<20+.05);a.ok(!('settlements'in twenty));console.log(JSON.stringify({ok:true,areaM2,sum,totalCells:cells.size,edgeWeight:cells.get(edge),twenty,checks:10}));}
