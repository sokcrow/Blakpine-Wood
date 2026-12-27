// lamina_nino.js — the clothes of the painted sheet of the child, as numbers: half widths, front and back at every height, read from
// the outline of the sheet (chin 291, floor 1397). A shirt, bermudas and sneakers are fitted to them ring by ring.
import {limb} from './body.js';
import {Shape,H,FLOOR} from './kit.js';
import {clamp,lerp} from './mesh.js';
const at=(T,y)=>{let i=0;while(i<T.length-2&&T[i+1][0]<y)i++;const a=T[i],b=T[i+1],t=clamp((y-a[0])/(b[0]-a[0]));return a.map((v,k)=>lerp(v,b[k],t))};
// [height, half width (0 = leave it to the shoulder), front, back]
const SHIRT=[[330,0,29,-46],[341,0,34,-51],[353,0,40,-56],[378,0,50,-63],[414,0,64,-70],[440,0,70,-73],[441,86,70,-73],[474,85,76,-76],[535,85,83,-81],[595,91,89,-86],[655,101.5,98,-92],[707,107.5,102,-97]],
 SHORTS=[/* what the shirt covers stays well inside it */[606,74,74,-73],[638,80,80,-77],[690,94,83,-81],[712,102,84,-84],[742,107,83,-85]];
// the sleeve: outer and inner corner, front and back, at each place of the arm
const SLEEVE=[[0,[111,392,77,480,14,-58]],[.55,[134,440,81,506,19,-65]],[1.35,[159,492,88,534,25,-70]]],LEG=[[-.5,[113,806,2.5,806,82,-86]],[0,[120,860,3.5,860,80,-88]],[.8,[128,944,6,946,77,-92.5]]];
const put=(g,i,p)=>{g.px[i]=p;g.P[i]=[p[0]/H,(FLOOR-p[1])/H,p[2]/H]};
// moves a ring until its width and depth are those of the sheet
const fitTo=T=>r=>{const y=r.reduce((s,p)=>s+p[1],0)/r.length;if(y<T[0][0]-6)return;const w=Math.max(...r.map(p=>Math.abs(p[0]))),f=Math.max(...r.map(p=>p[2])),b=Math.min(...r.map(p=>p[2]));for(const p of r){const t=at(T,p[1]),q=at(T,y);if(q[1])p[0]*=q[1]/w;p[2]*=p[2]>0?t[2]/f:t[3]/b}};
export const shirtFit=fitTo(SHIRT),shortsFit=fitTo(SHORTS);
const tube=T=>(s,t,e=0)=>{const i=Math.max(0,T.findIndex((r,k)=>k==T.length-1||T[k+1][0]>=t)),a=T[Math.min(i,T.length-2)],b=T[Math.min(i,T.length-2)+1],k=(t-a[0])/(b[0]-a[0]),r=limb(a[1].map((v,j)=>lerp(v,b[1][j],k)),s=='L'?1:-1,.76);if(!e)return r;const c=r.reduce((o,p)=>o.map((v,j)=>v+p[j]/8),[0,0,0]);return r.map(p=>{const d=p.map((v,j)=>v-c[j]),l=Math.hypot(...d)||1;return p.map((v,j)=>v+d[j]/l*e)})};
export const sleeveRing=tube(SLEEVE),shortsRing=tube(LEG);
export const SLEEVES=[[0,0],[.55,0],[1.35,0]],LEGS=[[-.5,0],[0,0],[.8,0]];
// the folds, as flat planes of a second tone. Front and side as they are seen; the back as seen from behind
const F={camisa:{f:[[[102,652],[57,627],[-57,692],[-65,720],[120,720]],[[-35,519],[-78,573],[-88,569],[-112,720],[-79,720]],[[90,390],[65,408],[80,517],[78,549],[84,560],[128,511],[96,460]],[[-92,388],[-94,462],[-128,511],[-84,560],[-61,412]]],
  s:[[[-44,512],[-12,587],[-10,617],[-24,617],[-58,583],[-32,720],[60,720],[58,560],[20,600],[-10,530]],[[62,512],[60,560],[36,720],[110,720],[81,563],[72,512]]],
  b:[[[94,595],[70,638],[55,640],[-23,720],[120,720]],[[92,394],[59,428],[80,535],[84,560],[130,511],[96,450]],[[-82,388],[-92,456],[-124,511],[-84,560],[-112,720],[-104,694],[-27,609],[-41,507],[-80,573],[-61,434]]]},
 bermuda:{f:[[[-47,690],[-19,690],[-2,732],[-6,960],[-68,960],[-57,846]],[[-120,690],[-68,724],[-128,892]],[[4,732],[71,850],[73,960],[6,960]],[[104,700],[140,884],[125,930]]],
  s:[[[-90,690],[-51,724],[3,960],[-72,960],[-81,816]],[[16,808],[53,690],[77,900],[70,960],[49,960]]],
  b:[[[-52,800],[0,774],[-4,960],[-56,960]],[[2,783],[61,808],[61,960],[4,960]],[[-120,700],[-73,720],[-131,892]],[[103,716],[133,900],[103,825]]]}};
export const folds=(n,k)=>F[n][k].map(p=>k=='b'?p.map(([x,y])=>[-x,y]):p);
// ---- low sneakers with a round toe: laces, or the two straps of the sheet
// [back height, front height, half width, back, front]
const UP=[[1267,1276,25,-55,4],[1286,1277,33,-67,11],[1312,1298,38,-71,44],[1328,1322,42,-73,84],[1346,1343,46,-74,108],[1357,1357,47.5,-74,114]],SOLE=[[1354,1354,51,-78,119],[1390,1390,51,-78,120],[1397,1397,47,-73,114]],N=16;
const oval=([yb,yf,w,b,f],cx,m,e=0)=>Array.from({length:N},(_,i)=>{const a=i/N*2*Math.PI,s=Math.sin(a),c=Math.cos(a),q=(v,p)=>Math.sign(v)*Math.abs(v)**p,z0=(b+f)/2-(f-b)*.06,z=c>0?z0+(f-z0+e)*q(c,.86):z0+(z0-b+e)*q(c,.72);return[m*(cx+(w+e)*q(s,.72)),lerp(yb,yf,clamp((z-b)/(f-b))),z]});
export function sneakers(X,c,c2,straps){const{B,L,flat}=X,g=new Shape('Calzado',{layer:3,mat:'tela'}),l=B.D.leg[7],cx=(l[0]+l[2])/2;g.sides=true;flat('k_tenis',c,.4);flat('k_tenis2',c2,.4);
 for(const s of'LR'){const m=s=='L'?1:-1,fl=m<0,W=q=>q[2]>48?{['Toes'+s]:.8,['Foot'+s]:.2}:{['Foot'+s]:1},top=L.legW(s,5.15),R=UP.map((r,i)=>g.ring(oval(r,cx,1).map(p=>[m*p[0],p[1],p[2]]),i<2?top:W)),S=SOLE.map(r=>g.ring(oval(r,cx,1).map(p=>[m*p[0],p[1],p[2]]),W));
  g.loft(R.slice(0,2),'k_tenis2',{flip:fl});g.loft(R.slice(1,4),'k_tenis',{flip:fl});
  /* the toe cap is of the second colour */g.loft(R.slice(3),'k_tenis2',{flip:fl,skip:(r,i)=>i>2&&i<N-3});g.loft(R.slice(3),'k_tenis',{flip:fl,skip:(r,i)=>i<=2||i>=N-3});
  g.loft(S,'k_tenis2',{flip:fl});g.loft([R.at(-1),S[0]],'k_tenis2',{flip:fl});g.cap(S.at(-1),'k_tenis2',!fl);
  // bands over the instep: straps are wide and thick, laces thin
  const row=(t,e)=>{const i=Math.min(UP.length-2,Math.floor(t));return oval(UP[i].map((v,k)=>lerp(v,UP[i+1][k],t-i)),cx,1,e)},cols=[13,14,15,0,1,2,3];
  for(const[a,b,e]of straps?[[1.05,1.7,4.5],[2.0,2.6,4.5]]:[[1.35,1.55,2.5],[1.85,2.05,2.5],[2.35,2.55,2.5]]){const q=[[a,-1],[a,e],[b,e],[b,-1]].map(([t,k])=>g.ring(cols.map(i=>{const p=row(t,k)[i];return[m*p[0],p[1]-(k>0?e*.6:0),p[2]]}),W));g.loft(q,straps?'k_tenis2':'k_tenis',{flip:fl,open:true})}}
 /* round already: no cut more */g.inkW=[];for(const F of g.F)F.tag={...F.tag,facet:1};return g}
