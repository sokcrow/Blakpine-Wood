// sculpt.js — volume that the twelve-sided rings cannot hold. Skin and clothes get finer quads, then one shared
// field pushes them outwards, so a shirt follows the chest under it and nothing has to be fitted twice.
import {grey} from './paint.js';
import {H,FLOOR} from './kit.js';
import {clamp,lerp,smooth,sub,cross,norm,add,mul,dot} from './mesh.js';
// head: size against the body · legs: length · curve: how much new corners round the outline
// arm / leg: [ring, front, back, outer, inner] in sheet pixels, added around the limb
// lumps(D): [bones, centre, radii, direction, height]; drawn on the left, mirrored to the right
const STILL=[[0,0,0,0,0],[5,0,0,0,0]],SOFT={head:1,legs:1,curve:.9,arm:STILL,leg:STILL,lumps:()=>[]};
export const FORMS={delgada:SOFT,curvy:SOFT,
 musculoso:{head:.8,legs:1.07,curve:.75,
  arm:[[-.3,0,0,0,0],[.3,8,8,13,0],[.72,4,2,2,0],[1.15,12,10,5,5],[1.8,2,3,0,0],[3,0,0,0,0],[4.2,8,7,9,5],[4.6,5,4,5,2],[5,0,0,0,0]],
  leg:[[-.2,3,0,2,0],[.3,12,8,8,2],[.75,12,4,5,8],[1.05,2,2,0,3],[2.6,0,0,0,0],[3.4,0,3,1,0],[4.1,3,13,8,8],[4.5,2,10,6,5],[5,0,0,0,0]],
  lumps:D=>{const T=D.torso,[y0,y1,y2,y3,y4,y5,y6]=T.map(r=>r[0]),w=T[2][1],f=T[2][2],b=T[2][3];return[
   ['T',[w*.5,lerp(y1,y2,.42),f*.8],[70,58,95],[.12,.1,1],17],['T',[0,lerp(y1,y2,.4),f],[17,70,60],[0,0,-1],8],
   ['T',[w*.5,y2+30,f*.8],[70,24,80],[0,0,-1],8],
   ['T',[w*1.05,y2-8,-14],[62,95,100],[1,0,-.25],15],
   ['T',[50,322,-22],[62,46,70],[.45,-1,-.1],24],
   ['T',[52,y1+22,b],[60,75,70],[.1,0,-1],10],['T',[0,y3,T[3][3]],[18,150,60],[0,0,-1*-1],7],
   ['HG',[T[6][1]*.5,y6-14,T[6][3]],[66,72,80],[.1,-.1,-1],11],['HG',[T[6][1]*.5,y6+58,T[6][3]+8],[66,64,80],[.1,0,-1],11],['HG',[0,y6-10,T[6][3]],[15,70,60],[0,0,1],7]]}},
 reloj:{head:.8,legs:1.1,curve:1,
  arm:[[-.3,0,0,0,0],[.25,2,2,4,0],[1,1,2,0,2],[2,0,0,0,0],[4.2,2,3,3,1],[5,0,0,0,0]],
  leg:[[-.2,2,2,1,0],[.3,7,7,4,0],[.7,6,3,3,4],[1.1,1,1,0,1],[2.6,0,0,0,0],[3.4,0,3,1,0],[4.1,1,9,5,5],[4.5,0,7,4,3],[5,0,0,0,0]],
  lumps:D=>{const T=D.torso,[y0,y1,y2,y3,y4,y5,y6]=T.map(r=>r[0]),w=T[2][1],f=T[2][2];return[
   ['T',[w*.5,y2-10,f],[50,50,80],[.2,.1,1],15],['T',[0,y2-14,f],[14,54,60],[0,0,-1],9],
   ['T',[w*.5,y2+36,f*.8],[60,22,70],[0,0,-1],8],
   ['T',[0,y4-6,T[4][3]],[22,120,60],[0,0,1],6],
   ['TH',[0,lerp(y4,y5,.75),T[5][2]],[60,52,60],[0,0,1],5],
   ['HG',[T[6][1]*.48,y6-26,T[6][3]],[76,88,95],[.10,0,-1],17],['HG',[T[6][1]*.46,y6+58,T[6][3]+6],[70,72,90],[.05,0,-1],19],['HG',[0,y6,T[6][3]],[15,80,70],[0,0,1],12],
   ['HG',[T[6][1]*1.02,y6+14,-6],[60,95,95],[1,0,0],6]]}}};
// the rest are the same muscles, softer or harder
const part=(f,k,o={})=>({...f,...o,arm:f.arm.map(r=>r.map((v,i)=>i?v*k:v)),leg:f.leg.map(r=>r.map((v,i)=>i?v*k:v)),lumps:D=>f.lumps(D).map(l=>[...l.slice(0,4),l[4]*k])}),F0=FORMS;
Object.assign(F0,{esbelto:part(F0.musculoso,.25,{head:.8,legs:1.1,curve:.95}),atletico:part(F0.musculoso,.62,{legs:1.09,curve:.85}),robusto:part(F0.musculoso,.42,{head:.83,legs:1.02,curve:1}),
 esbelta:part(F0.reloj,.55,{legs:1.12}),atleta:part(F0.reloj,1,{legs:1.1,curve:.9}),voluptuosa:part(F0.reloj,1.05,{legs:1.06}),
 nino:{...SOFT,head:1.1,legs:.77,curve:1},adolescente:{...SOFT,head:.88,legs:1.03,curve:1}});
// muscle that comes with the people, added to any build: on women it leaves the chest to its own form
Object.assign(F0,{fuerza:part(F0.musculoso,1.05,{head:1,legs:1,curve:0}),fuerza_f:part(F0.musculoso,1.15,{head:1,legs:1,curve:0,lumps:D=>F0.musculoso.lumps(D).filter((_,i)=>i>2&&i<7).map(l=>[...l.slice(0,4),l[4]*1.05])})});
const G={T:/^(Chest|Spine|Neck|Cape)/,H:/^(Hips|Spine)$/,HG:/^(Hips|Thigh|Skirt)/,TH:/^(Hips|Spine|Skirt)/};
// every quad into four; new corners lie on the curve given by both ends, never on the head
export function refine(p,k){const N=p.normals(),E=new Map(),n0=p.P.length,F0=p.F;
 const hd=i=>{const w=p.W[i];let s=w.Head||0;for(const b in w)if(/^(Hand|Fingers|Thumb|Index|Middle|Ring|Pinky|Foot|Toes)/.test(b))s+=w[b]*.8;return s},mixAll=l=>{const r={};for(const i of l)for(const b in p.W[i])r[b]=(r[b]||0)+p.W[i][b]/l.length;return r};
 const put=(q,w)=>{p.px.push([q[0]*H,FLOOR-q[1]*H,q[2]*H]);return p.v(q,w)};
 const edge=(a,b)=>{const key=a<b?a*1e6+b:b*1e6+a;if(E.has(key))return E.get(key);const A=p.P[a],B=p.P[b],d=sub(B,A);let m=mul(add(A,B),.5),c=k*(1-Math.min(1,Math.max(hd(a),hd(b))));
  // a sharp turn between both ends is a real edge and stays one
  if(c>0&&dot(N[a],N[b])>.25){const s=add(mul(N[a],-dot(d,N[a])),mul(N[b],dot(d,N[b])));m=add(m,mul(s,c/8))}const i=put(m,mixAll([a,b]));E.set(key,i);return i};
 p.F=[];for(const F of F0){const f=F.f,e=f.map((a,i)=>edge(a,f[(i+1)%4])),P=e.map(i=>p.P[i]),q=f.map(i=>p.P[i]);
  const c=put(sub(mul(P.reduce(add,[0,0,0]),.5),mul(q.reduce(add,[0,0,0]),.25)),mixAll(f)),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],u=F.uv,ue=u.map((a,i)=>mid(a,u[(i+1)%4])),uc=mid(ue[0],ue[2]);
  for(let i=0;i<4;i++){const j=(i+3)%4,g=[f[i],e[i],c,e[j]],v=[u[i],ue[i],uc,ue[j]];/* keep the first corner where it was: shading and tags count from it */const r=(4-i)%4;p.F.push({...F,f:g.map((_,z)=>g[(z+r)%4]),uv:v.map((_,z)=>v[(z+r)%4])})}}
 return p}
const row=(T,t)=>{let i=0;while(i<T.length-2&&T[i+1][0]<t)i++;const a=T[i],b=T[i+1],k=smooth(a[0],b[0],t);return a.map((v,j)=>lerp(v,b[j],k))};
export function field(B){const D=B.D,list=B.forms;if(!list.length)return null;
 const ax={};for(const s of'LR'){ax['A'+s]=[...B.rows.arm[s],...B.rows.hand[s]].map(cen);ax['G'+s]=B.rows.leg[s].map(cen)}
 function cen(r){return r.reduce((a,p)=>a.map((v,i)=>v+p[i]/r.length),[0,0,0])}
 const limb=(A,p,T,m,amt,o)=>{let best=1e9,t=0,c=null,d=null;for(let i=0;i<A.length-1;i++){const e=sub(A[i+1],A[i]),L=dot(e,e)||1,u=(dot(sub(p,A[i]),e))/L,k=clamp(u,i?0:-.5,1),q=add(A[i],mul(e,k)),r=Math.hypot(...sub(p,q));if(r<best){best=r;t=i+k;c=q;d=norm(e)}}
  const v=sub(p,c),l=Math.hypot(...v);if(l<6)return;const[,f,b,ou,inn]=row(T,t),z=v[2]/l,x=norm(cross(d,[0,0,1])),side=dot(v,x)/l*(x[0]*m>0?1:-1),k=amt*((z>0?f:b)*z*z+(side>0?ou:inn)*side*side);for(let i=0;i<3;i++)o[i]+=v[i]/l*k};
 // each breast is one round form with its own fullest point low on the chest: long slope above, full turn below.
 // Cloth bridges the hollow between them instead of sinking into it
 const bu=B.dome,dome=(p,cloth)=>{if(!bu||p[2]<-10)return 0;let x=Math.abs(p[0]),dx=x-bu.x;if(dx<0)dx*=cloth?.35:.8;const dy=p[1]-bu.y,e=(dx/(dx>0?bu.rx*1.12:bu.rx))**2+(dy/(dy>0?bu.dn:bu.up))**2;if(e>=1)return 0;return bu.h*(1-e)**(dy>0?.6:.6)};
 const L=list.map(([n,a])=>[FORMS[n],a,FORMS[n].lumps(D)]);
 return(p,W,cloth)=>{const o=[0,0,0],g={T:0,H:0,HG:0,TH:0},lm={};for(const b in W){for(const k in g)if(G[k].test(b))g[k]+=W[b];const q=/^(UpperArm|Forearm|Thigh|Shin)([LR])$/.exec(b);if(q){const k=(q[1][0]=='U'||q[1][0]=='F'?'A':'G')+q[2];lm[k]=(lm[k]||0)+W[b]}}
  for(const[F,amt,U]of L){for(const k in lm)limb(ax[k],p,k[0]=='A'?F.arm:F.leg,k[1]=='L'?1:-1,amt*lm[k],o);
   for(const[gr,c,r,d,h]of U){if(!g[gr])continue;for(const m of c[0]?[1,-1]:[1]){const e=((p[0]-m*c[0])/r[0])**2+((p[1]-c[1])/r[1])**2+((p[2]-c[2])/r[2])**2;if(e>=1)continue;const k=(1-e)**2*h*amt*Math.min(1,g[gr])/Math.hypot(...d);o[0]+=m*d[0]*k;o[1]+=d[1]*k;o[2]+=d[2]*k}}}
  if(g.T&&bu){const k=dome(p,cloth)*Math.min(1,g.T);if(k){o[2]+=k*.97;o[0]+=Math.sign(p[0])*k*.16*smooth(0,bu.x,Math.abs(p[0]));o[1]+=k*.05}}
  return o}}
// comic shadow for sculpted bodies: instead of one tone per small quad, the edge of the light is traced across the
// surface and painted into the texture as a clean shape. Returns the patches of every chart: [corners in the chart, light at each]
const SUN=norm([-.42,.62,.66]);
export function cel(parts,charts,dome){for(const p of parts){if(p.mat!='piel'&&p.mat!='tela'||p.name=='Cabello')continue;let N=p.normals();
  // neighbours are averaged twice, so small bumps do not break the shape
  const near=p.P.map(()=>new Set());for(const{f}of p.F)f.forEach((a,i)=>{near[a].add(f[(i+1)%4]);near[f[(i+1)%4]].add(a)});for(let k=0;k<2;k++)N=N.map((n,i)=>{let s=mul(n,2);for(const j of near[i])s=add(s,N[j]);const l=Math.hypot(...s);return l>1e-9?mul(s,1/l):n});
  const at=N.map(n=>n[0]*SUN[0]+n[1]*SUN[1]+(n[2]<0?-n[2]*.8:n[2])*SUN[2]);
  // the shade of the arm tapers off at the wrist: the hand has its own drawing
  if(p.mat=='piel')p.W.forEach((w,i)=>{if(((w.HandL||0)+(w.HandR||0))>.3)at[i]=Math.max(at[i],.4)});
  if(dome&&/^(Cuerpo|Torso|Vestido)$/.test(p.name))for(const F of p.F)if(/_f$/.test(F.chart)&&!F.tag?.sleeve&&F.f.every(i=>(p.W[i].Chest||0)>.5)&&charts[F.chart])charts[F.chart].bust=dome;
  for(const F of p.F){const c=charts[F.chart],q=F.tag||{};if(!c||c.strip||q.inside||q.rim||q.z=='cabeza'||q.z=='oreja'||q.z=='papada'||q.z=='mano'||q.mask||q.glow)continue;F.cel=1;(c.cel??=[]).push([F.uv.map(u=>[...u]),F.f.map(i=>at[i]),p.mat])}}}
const below=(P,L,t)=>{const o=[];P.forEach((a,i)=>{const j=(i+1)%P.length,b=P[j],x=L[i]-t,y=L[j]-t;if(x<0)o.push(a);if(x<0!=y<0)o.push([lerp(a[0],b[0],x/(x-y)),lerp(a[1],b[1],x/(x-y))])});return o};
// a crescent under each breast: outer edge follows the form, inner edge is the same curve moved up and in
const crescent=(x,d)=>{if(d.h<8)return;const t=Math.min(1,d.h/30);x.save();x.globalCompositeOperation='multiply';x.fillStyle='#d3c3c4';for(const m of[1,-1]){const cx=m*d.x*1.02,rx=d.rx*.88,ry=d.dn*.80,cy=d.y+3,P=[];for(let i=0;i<=12;i++){const a=lerp(-.06,1.02,i/12)*Math.PI;P.push([cx+m*Math.cos(a)*rx,cy+Math.sin(a)*ry])}for(let i=12;i>=0;i--){const a=lerp(-.06,1.02,i/12)*Math.PI;P.push([cx+m*Math.cos(a)*rx-m*3*t,cy+Math.sin(a)*(ry-(4+9*t)*Math.max(0,Math.sin(a)))])}x.beginPath();P.forEach((q,i)=>x[i?'lineTo':'moveTo'](...q));x.fill()}x.restore()};
// the shade of the skin leans to red, and to its own side on green and blue peoples
const skinTint=c=>{const v=c?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):[1,0,0];const t=v[2]>=v[0]?'#b8bed8':v[1]>v[0]*1.04?'#b9d0b8':'#d9bcb4',g=c?grey(c):0;/* stone has no blood in its shade */return g?'#'+[1,3,5].map((i,k)=>Math.round(lerp(parseInt(t.slice(i,i+2),16),[193,192,198][k],g)).toString(16).padStart(2,'0')).join(''):t};
export function celPaint(x,list,bust,skin){if(bust)crescent(x,bust);if(!list)return;x.save();x.globalCompositeOperation='multiply';for(const[mat,t,col]of[['piel',.02,skinTint(skin)],['tela',.10,'#cdc7d0'],['tela',-.22,'#d6d0d8']]){x.beginPath();for(const[P,L,m]of list){if(m!=mat)continue;const cx=(P[0][0]+P[2][0])/2,cy=(P[0][1]+P[2][1])/2,g=below(P,L,t);if(g.length<3)continue;
   // grown by a hair so no light line shows between patches, and always wound the same way
   let s=0;g.forEach((a,i)=>{const b=g[(i+1)%g.length];s+=a[0]*b[1]-b[0]*a[1]});if(s<0)g.reverse();g.forEach((a,i)=>{const d=Math.hypot(a[0]-cx,a[1]-cy)||1;x[i?'lineTo':'moveTo'](a[0]+(a[0]-cx)/d*.5,a[1]+(a[1]-cy)/d*.5)});x.closePath()}x.fillStyle=col;x.fill()}x.restore()}
export function sculpt(parts,B){const fd=field(B);if(!fd)return;const curve=B.forms.reduce((s,[n,a])=>s+FORMS[n].curve*a,0)||.8;
 for(const p of parts){if(/^(Arma|Escudo|Cabello)$/.test(p.name))continue;if(/piel|tela|metal/.test(p.mat)&&p.px&&(p.F.length>30||p.W.some(w=>(w.Chest||0)>.5)&&p.F.length>11&&/^(Peto|Poncho|Capelina|Capa)/.test(p.name))&&!/bota/i.test(p.name)&&!p.inkW)refine(p,curve);
  // skin under a tight sleeve is dropped down to the hem: what is not seen is not there, so it cannot poke through
  if(p==B.part&&B.hideArm){const A=B.rows.arm,at=q=>{const s=q[0]>0?'L':'R',C=A[s].map(r=>r.reduce((a,v)=>a.map((x,i)=>x+v[i]/r.length),[0,0,0]));let b=1e9,t=9;for(let i=0;i<C.length-1;i++){const e=sub(C[i+1],C[i]),u=clamp(dot(sub(q,C[i]),e)/dot(e,e),0,1),d=Math.hypot(...sub(q,add(C[i],mul(e,u))));if(d<b){b=d;t=i+u}}return t};p.F=p.F.filter(F=>F.tag?.z!='brazo'||F.f.some(i=>at([p.P[i][0]*H,FLOOR-p.P[i][1]*H,p.P[i][2]*H])>B.hideArm))}
  // a poncho hangs from the bust with air behind it
  const hang=/^Poncho/.test(p.name)&&B.D.torso[2];if(hang)p.P.forEach(q=>{const x=q[0]*H,y=FLOOR-q[1]*H;if(q[2]>0)q[2]+=(B.fem?20:16)*Math.exp(-(((y-hang[0]+15)/75)**2)-(x/125)**4)/H});
  p.P.forEach((q,i)=>{const o=fd([q[0]*H,FLOOR-q[1]*H,q[2]*H],p.W[i],p.mat!='piel');q[0]+=o[0]/H;q[1]-=o[1]/H;q[2]+=o[2]/H})}}
