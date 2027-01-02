// sculpt.js — volume that the twelve-sided rings cannot hold. Skin and clothes get finer quads, then one shared
// field pushes them outwards, so a shirt follows the chest under it and nothing has to be fitted twice.
import {grey} from './paint.js';
import {weld} from './pulida.js';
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
for(const n of['delgada','curvy','reloj'])F0['antes_'+n]=F0[n];
Object.assign(F0,{antes_esbelta:part(F0.reloj,.55,{legs:1.12}),antes_atleta:part(F0.reloj,1,{legs:1.1,curve:.9}),antes_voluptuosa:part(F0.reloj,1.05,{legs:1.06})});
// the measured woman: her rings already stand on the outline, so only what lies between two of them is added here. lite = see split()
// how full the seat is, 0 to 1
const seatSize=D=>clamp((-D.torso[6][3]-72)/62);
// the seat gives a little to the thigh from the middle of its height down, on skin and cloth alike: sitting, the turn is spread over
// all of it instead of standing out as one corner at the back
export function seatBend(parts,B){if(!B.dome?.her)return;const T=B.D.torso,y5=T[5][0],y6=T[6][0],d=-T[6][3];for(const p of parts){if(!/piel|tela|metal/.test(p.mat)||p.W.some(w=>Object.keys(w).some(k=>/^Skirt/.test(k))))continue;p.P.forEach((q,i)=>{const w=p.W[i],h=w.Hips||0,y=FLOOR-q[1]*H;if(h<.3||y<y5||y>B.D.crotch+30)return;const f=h*.26*smooth(y5+4,y6+6,y)*smooth(.10,.62,-q[2]*H/d);if(f<.01)return;const t=smooth(-26,26,q[0]*H),o={...w,Hips:h-f};if(t>.02)o.ThighL=(o.ThighL||0)+f*t;if(t<.98)o.ThighR=(o.ThighR||0)+f*(1-t);p.W[i]=o})}}
const HER={head:.81,legs:1,curve:1,lite:1,arm:STILL,leg:[[0,0,0,0,0],[.5,3,0,0,3],[1,0,0,0,0],[4,0,0,0,0],[4.5,0,3.5,1.5,-2],[5,0,0,0,0]],lumps:D=>{const T=D.torso,z=seatSize(D),y=(T[5][0]+T[6][0])/2;return[/* two round forms and the soft valley between them */['HG',[T[6][1]*.47,y+4,T[6][3]],[T[6][1]*.62,70,90],[.06,0,-1],16+5*z],['HG',[0,T[6][0]-10,T[6][3]],[17,74,64],[0,0,1],7+5*z],/* the side goes round from waist to thigh */['HG',[T[6][1]*.98,y+4,-4],[60,62,90],[1,0,0],4+4*z]]}};
// the measured man, in the same way: flat full plates on the chest, the shoulder round over the arm, a channel down the back. k = how hard
const HIM=(k,o={})=>({head:.73,legs:1,curve:1,lite:1,
 arm:[[-.6,0,0,0,0],[-.2,2*k,2*k,5*k,0],[.5,6*k,5*k,7*k,0],[1,3*k,2*k,2*k,0],[1.5,6*k,4*k,3*k,3*k],[2,0,0,0,0],[3,0,0,0,0],[4,2*k,1*k,3*k,1*k],[4.45,3*k,3*k,5*k,2*k],[5,0,0,0,0]],
 leg:[[0,0,0,0,0],[.5,7*k,3*k,6*k,2*k],[1,1,0,0,0],[4,0,0,0,0],[4.45,0,3+6*k,2+5*k,1],[5,0,0,0,0]],
 lumps:D=>{const T=D.torso,[y0,y1,y2,y3,y4,y5,y6]=T.map(r=>r[0]),w=T[2][1],f=T[2][2],b=T[2][3];return[
  ['T',[w*.50,lerp(y1,y2,.55),f*.9],[66,84,90],[.10,.02,1],5*k],['T',[0,lerp(y1,y2,.45),f],[24,72,60],[0,0,-1],17*k],
  ['T',[48,322,-24],[58,40,66],[.4,-1,-.1],15*k],['T',[w*.98,y2+22,-26],[50,62,76],[1,0,-.35],6*k],
  ['T',[50,y1+14,b],[52,66,70],[.1,0,-1],8*k],['T',[0,lerp(y2,y4,.5),b*.9],[19,175,70],[0,0,1],13*k],
  ['TH',[0,lerp(y3,y5,.55),T[4][2]],[13,110,50],[0,0,-1],3*k],
  ['HG',[T[6][1]*.48,(y5+y6)/2+8,T[6][3]],[T[6][1]*.60,66,80],[.06,0,-1],13],['HG',[0,y6-10,T[6][3]],[15,66,60],[0,0,1],7],
  ['HG',[T[6][1]*.98,(y5+y6)/2+6,-4],[60,62,90],[1,0,0],3],
  /* a round belly, fullest under the navel */...(D.belly?[['TH',[0,lerp(y4,y5,.45),T[4][2]],[108,104,84],[0,.1,1],15*D.belly]]:[]),...(k>1?[/* the plate of the chest stands over the belly */['T',[w*.46,y2-12,f*.95],[62,44,80],[0,0,1],7],['T',[w*.40,y2+38,f*.9],[80,30,70],[0,0,-1],9],['T',[w*.90,y2+18,-40],[50,84,70],[1,0,-.5],9*(k-1)*2]]:[])]},...o});
// the strong man, from the MARCADO sheet: the big muscles only. A round shoulder that ends in a notch, both heads of the arm, a narrow elbow, a
// full forearm that thins to the wrist; the thigh swells, the knee is narrow and the calf turns out again
const MARKED=HIM(1.45,{
 arm:[[-.6,0,0,3,0],[-.2,4,4,9,0],[.3,11,11,16,0],[.62,9,9,12,0],[.95,1,1,-1,0],[1.5,14,11,5,6],[1.8,10,8,3,5],[2.3,1,0,-1,0],[3,-2,-3,-1,-4],[4,4,2,3,2],[4.25,6,5,8,8],[4.5,4,3,7,4],[4.75,0,0,1,0],[5,-1,-1,-1,-1]],
 leg:[[0,0,0,0,0],[.25,8,3,7,2],[.5,10,5,8,4],[.75,5,3,1,6],[1,-1,-2,-6,-3],[2,1,-4,-6,-5],[3,-1,-1,-3,-2],[4,-1,5,2,2],[4.25,-1,9,5,6],[4.5,-1,7,3,4],[4.75,0,1,-2,-1],[5,0,-1,0,0]]});
Object.assign(F0,{antes_musculoso:F0.musculoso,antes_esbelto:part(F0.musculoso,.25,{head:.8,legs:1.1,curve:.95}),antes_atletico:part(F0.musculoso,.62,{legs:1.09,curve:.85}),atletico:HIM(1),antes_robusto:part(F0.musculoso,.42,{head:.83,legs:1.02,curve:1}),
 ...Object.fromEntries(['delgada','curvy','reloj','esbelta','atleta','voluptuosa'].map(n=>[n,HER])),
 // the two drawn women stand on longer legs
 voluptuosa_adulta:{...HER,legs:1.333},esbelta_joven:{...HER,legs:1.227},
 antes_nino:{...SOFT,head:1.1,legs:.77,curve:1},/* the human child is measured on its sheet; its approved head is 3 % larger there */nino:{...SOFT,head:.94,legs:1,curve:1},adolescente:{...SOFT,head:.88,legs:1.03,curve:1}});
// muscle that comes with the people, added to any build: on women it leaves the chest to its own form
Object.assign(F0,{fuerza:part(F0.musculoso,1.05,{head:1,legs:1,curve:0}),fuerza_f:part(F0.musculoso,1.15,{head:1,legs:1,curve:0,lumps:D=>F0.antes_musculoso.lumps(D).filter((_,i)=>i>2&&i<7).map(l=>[...l.slice(0,4),l[4]*1.05])})});
// the other three stand on the same plan: hardly marked, hard and wide at the back, and soft with a round belly
Object.assign(F0,{esbelto:HIM(.3),musculoso:MARKED,robusto:HIM(.55)});
const G={T:/^(Chest|Spine|Neck|Cape)/,H:/^(Hips|Spine)$/,HG:/^(Hips|Thigh|Skirt)/,TH:/^(Hips|Spine|Skirt)/};
// every quad into four; new corners lie on the curve given by both ends, never on the head
// the hand is modelled as it should be seen and is never subdivided. Its first band takes the arm, twice as fine, on one side and the palm on
// the other: every two quads become three, the middle one a kite that opens from a corner of the palm. No new point, and an even shade
const band=(p,hands,mid)=>{const by={},half=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];for(const F of hands){if(F.tag.wrist==null){p.F.push(F);continue}(by[F.tag.s]??=[])[F.tag.wrist]=F}
 for(const s in by)for(let i=0,nn=by[s].length;i<nn;i+=2){const A=by[s][i+1],B=by[s][(i+2)%nn],sh=A.f.filter(v=>B.f.includes(v)),turn=F=>{/* until the edge that was cut comes first */let r=0;while(r<4&&mid(F.f[r],F.f[(r+1)%4])==null)r++;if(r>3)return null;const f=F.f.map((_,z)=>F.f[(z+r)%4]),u=F.uv.map((_,z)=>F.uv[(z+r)%4]);return{F,f,u,m:mid(f[0],f[1]),um:half(u[0],u[1])}},a=turn(A),b=turn(B);if(!a||!b){p.F.push(A,B);continue}
  const[n,o]=sh.includes(a.f[1])?[a,b]:[b,a],put=(q,f,uv)=>p.F.push({...q.F,f,uv});put(n,[n.f[0],n.m,n.f[2],n.f[3]],[n.u[0],n.um,n.u[2],n.u[3]]);put(o,[o.m,o.f[1],o.f[2],o.f[3]],[o.um,o.u[1],o.u[2],o.u[3]]);put(n,[n.f[2],n.m,n.f[1],o.m],[n.u[2],n.um,n.u[1],o.um])}};
export function refine(p,k){const N=p.normals(),E=new Map(),n0=p.P.length,isH=F=>F.tag?.z=='mano'||/* the head of a boy is drawn in planes and stays as it is: only its lowest band takes the finer neck */(F.tag?.own?.fine||F.tag?.own?.plain)&&F.tag.z!='cuello',hands=p.F.filter(isH),F0=p.F.filter(F=>!isH(F));
 const hd=i=>{const w=p.W[i];let s=w.Head||0;for(const b in w)if(/^(Hand|Fingers|Thumb|Index|Middle|Ring|Pinky|Foot|Toes)/.test(b))s+=w[b]*.8;return s},mixAll=l=>{const r={};for(const i of l)for(const b in p.W[i])r[b]=(r[b]||0)+p.W[i][b]/l.length;return r};
 const put=(q,w)=>{p.px.push([q[0]*H,FLOOR-q[1]*H,q[2]*H]);return p.v(q,w)};
 const edge=(a,b)=>{const key=a<b?a*1e6+b:b*1e6+a;if(E.has(key))return E.get(key);const A=p.P[a],B=p.P[b],d=sub(B,A);let m=mul(add(A,B),.5),c=k*(1-Math.min(1,Math.max(hd(a),hd(b))));
  // a sharp turn between both ends is a real edge and stays one
  if(c>0&&dot(N[a],N[b])>.25){const s=add(mul(N[a],-dot(d,N[a])),mul(N[b],dot(d,N[b])));m=add(m,mul(s,c/8))}const i=put(m,mixAll([a,b]));if(p.inkW)p.inkW[i]=((p.inkW[a]??1)+(p.inkW[b]??1))/2;E.set(key,i);return i};
 p.F=[];for(const F of F0){const f=F.f,e=f.map((a,i)=>edge(a,f[(i+1)%4])),P=e.map(i=>p.P[i]),q=f.map(i=>p.P[i]);
  const c=put(sub(mul(P.reduce(add,[0,0,0]),.5),mul(q.reduce(add,[0,0,0]),.25)),mixAll(f)),_=p.inkW&&(p.inkW[c]=f.reduce((s,i)=>s+(p.inkW[i]??1)/4,0)),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],u=F.uv,ue=u.map((a,i)=>mid(a,u[(i+1)%4])),uc=mid(ue[0],ue[2]);
  for(let i=0;i<4;i++){const j=(i+3)%4,g=[f[i],e[i],c,e[j]],v=[u[i],ue[i],uc,ue[j]];/* keep the first corner where it was: shading and tags count from it */const r=(4-i)%4;p.F.push({...F,f:g.map((_,z)=>g[(z+r)%4]),uv:v.map((_,z)=>v[(z+r)%4])})}}
 {const get=(a,b)=>E.get(a<b?a*1e6+b:b*1e6+a);band(p,hands,get);weld(p,get)}return p}
// the same rounding for a third of the triangles. A quad mesh is woven from closed strips: cutting whole strips in half leaves no gap and
// moves no corner. First the strips that run along the limbs (rounder cuts), then across, only where two rings stand further apart than far
export function split(p,k,far,bald){const isH=F=>F.tag?.z=='mano'||/* the finished head is already as fine as it should be */F.tag?.own?.fine&&F.tag.z!='cuello',hands=p.F.filter(isH);p.F=p.F.filter(F=>!isH(F));const pass=(way,again)=>{const N=p.normals(),up=new Map(),key=(a,b)=>a<b?a*1e6+b:b*1e6+a,root=q=>{let u=up.get(q);if(u==null){up.set(q,q);return q}while(u!=q){q=u;u=up.get(q)}return u},st=new Map(),G=p.F;
  for(const{f}of G)for(const i of[0,1])up.set(root(key(f[i],f[i+1])),root(key(f[i+2],f[(i+3)%4])));
  for(const F of G)for(const i of[0,1]){const f=F.f,q=root(key(f[i],f[i+1])),c=st.get(q)||{n:0,go:0,hand:0,len:0,cut:0,two:0};st.set(q,c);c.n++;c.hand+=/^(mano|oreja)/.test(F.tag?.z);c.len+=Math.hypot(...sub(p.P[f[i]],p.P[f[i+1]]))*H;if(F.tag?.cut&&!i)c.cut++;if(F.tag?.two&&!i)c.two++;if(F.tag?.whole&&!i)c.cut=-99;if(F.tag?.r!=null)c.go+=i==1?1:-1}
  const on=new Set();for(const[q,c]of st)if(c.hand<c.n*.5&&(again?c.go<0&&c.two>c.n*.5:way?c.go<0&&c.cut>=0&&(c.len/c.n>far||c.cut>c.n*.5):c.go>0))on.add(q);
  const hd=i=>{const w=p.W[i];let s=bald?0:w.Head||0;for(const b in w)if(/^(Hand|Fingers|Thumb|Index|Middle|Ring|Pinky|Foot|Toes)/.test(b))s+=w[b]*.8;return s},E=new Map(),mid=(a,b)=>{const q=key(a,b);if(E.has(q))return E.get(q);const A=p.P[a],B=p.P[b],d=sub(B,A);let m=mul(add(A,B),.5);const c=k*(1-Math.min(1,Math.max(hd(a),hd(b))));
   if(c>0&&dot(N[a],N[b])>.25)m=add(m,mul(add(mul(N[a],-dot(d,N[a])),mul(N[b],dot(d,N[b]))),c/8));const w={};for(const i of[a,b])for(const x in p.W[i])w[x]=(w[x]||0)+p.W[i][x]/2;p.px.push([m[0]*H,FLOOR-m[1]*H,m[2]*H]);N.push(norm(add(N[a],N[b])));const i=p.v(m,w);if(p.inkW)p.inkW[i]=((p.inkW[a]??1)+(p.inkW[b]??1))/2;E.set(q,i);return i},half=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  p.F=[];for(const F of G){const f=F.f,u=F.uv,x=on.has(root(key(f[0],f[1]))),y=on.has(root(key(f[1],f[2])));
   let L=[[f,u]];if(y){const a=mid(f[1],f[2]),b=mid(f[3],f[0]),ua=half(u[1],u[2]),ub=half(u[3],u[0]);L=[[[f[0],f[1],a,b],[u[0],u[1],ua,ub]],[[b,a,f[2],f[3]],[ub,ua,u[2],u[3]]]]}
   if(x)L=L.flatMap(([f,u])=>{const a=mid(f[0],f[1]),b=mid(f[2],f[3]),ua=half(u[0],u[1]),ub=half(u[2],u[3]);return[[[f[0],a,b,f[3]],[u[0],ua,ub,u[3]]],[[a,f[1],f[2],b],[ua,u[1],u[2],ub]]]});
   for(const[g,v]of L)p.F.push({...F,f:g,uv:v})}if(!way)cut=E};let cut;pass(0);pass(1);if(p.F.some(F=>F.tag?.two))pass(1,1);{const get=(a,b)=>cut.get(a<b?a*1e6+b:b*1e6+a);band(p,hands,get);weld(p,get)}return p}
// height of the breast over the ribs at a point of the front. r = 0 at its middle, 1 at its edge: a long soft slope above, a full turn below
// `cloth`: a shirt bridges the valley in one soft curve (a number is its neckline: what is bare above it follows the skin); `thick`: plate, wool and coats go over both as one form
const breast=(d,x,y,cloth,thick)=>{let dx=Math.abs(x)-d.x;const dy=y-d.y;if(dx<0){const t=1+dx/d.x,skin=dx*(d.lift?lerp(d.apart,.96,d.lift):d.apart),over=k=>-d.x*k*(1-t*t);dx=thick?over(.14):cloth?lerp(skin,over(.62),cloth===true?1:smooth(cloth-14,cloth+16,y)):skin}const o=dx>0?dx/Math.sqrt(dx*dx+dy*dy+1e-6):0,e=(dx/(dx>0?d.rx*1.04:d.rx))**2+(dy/(dy>0?/* what is stiff or thick runs down to the waist instead of turning in */d.dn*(thick?1.35:1):d.up))**2;if(e>=1)return 0;const c=dy/Math.sqrt(dx*dx+dy*dy+1e-6),L=d.lift||0;
 return d.h*(1-e)**(lerp(lerp(lerp(.78,.62,d.z||0),.62,L),lerp(lerp(.56,.60,d.z||0),.52,L),(1+c)/2)+/* towards the arm it runs out softly, so the edge of an armhole stays even */.35*L*o*o)};
// quads in rings around each breast, on skin and cloth alike: the squares of the chest in front of it are taken out and the hole is filled with
// ellipses that follow its form, so its outline is round from every side and what is painted there does not stretch
// They get smaller step by step up to the fullest point, closer together where the form turns most, so it closes in a curve and never in a lid.
// What another piece hides makes do with fewer: that is where the triangles of the finer front come from
const RINGS={5:[.985,.87,.69,.46,.21],4:[.975,.83,.59,.28],3:[.97,.74,.36],2:[.97,.60]};
function rings(p,d,fine=5){const box=F=>{const q=F.tag||{};if(q.inside||q.rim||q.sleeve||q.z&&q.z!='torso'||!(q.i<2||q.i>9)||!/_f$/.test(F.chart))return 0;let x=0,y=0,c=0,z=0;for(const i of F.f){x+=p.px[i][0]/4;y+=p.px[i][1]/4;z+=p.px[i][2]/4;c+=(p.W[i].Chest||0)/4}return c>.4&&z>0&&y>d.top&&y<d.low?Math.sign(x):0};
 for(const m of[1,-1]){const S=p.F.filter(F=>box(F)==m);if(S.length<8||new Set(S.map(F=>F.chart)).size>1)continue;
  // border of the piece: it has to be one loop with an even number of corners
  const nx=new Map(),ed=new Set(S.flatMap(F=>F.f.map((a,i)=>a+','+F.f[(i+1)%4])));let ok=1;for(const e of ed){const[a,b]=e.split(',').map(Number);if(!ed.has(b+','+a)){if(nx.has(a))ok=0;nx.set(a,b)}}
  const L=[];let a=[...nx.keys()][0];if(ok)do{L.push(a);a=nx.get(a)}while(a!==L[0]&&a!=null&&L.length<99);if(!ok||a==null||L.length!=nx.size||L.length%2||L.length<10)continue;
  const T=S.flatMap(F=>[[0,1,2],[0,2,3]].map(t=>({v:t.map(k=>F.f[k]),u:t.map(k=>F.uv[k])}))),uvOf=new Map(S.flatMap(F=>F.f.map((v,k)=>[v,F.uv[k]]))),n=L.length;
  // any point of the piece from its place in the front view: depth, bones and picture come from the square it falls in
  const at=(x,y)=>{let b=null,bd=1e9;for(const t of T){const[A,B,C]=t.v.map(i=>p.px[i]),D=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);if(Math.abs(D)<1e-6)continue;const v=((x-A[0])*(C[1]-A[1])-(C[0]-A[0])*(y-A[1]))/D,w=((B[0]-A[0])*(y-A[1])-(x-A[0])*(B[1]-A[1]))/D,k=[1-v-w,v,w],o=Math.max(0,-Math.min(...k));if(o<bd){bd=o;b={t,k:o?(q=>{const s=q[0]+q[1]+q[2];return q.map(v=>v/s)})(k.map(v=>Math.max(0,v))):k}}}
   const W={},z=b.t.v.reduce((s,i,j)=>s+p.px[i][2]*b.k[j],0),uv=[0,1].map(c=>b.t.u.reduce((s,u,j)=>s+u[c]*b.k[j],0));b.t.v.forEach((i,j)=>{for(const x in p.W[i])W[x]=(W[x]||0)+p.W[i][x]*b.k[j]});return{q:[x,y,z],W,uv}};
  // every spoke keeps the direction of its corner on the border; further in they open out evenly
  const ang=L.map(i=>{const q=p.px[i],dx=q[0]*m-d.x,dy=q[1]-d.y;return Math.atan2(dy/(dy>0?d.dn:d.up),dx/(dx>0?d.rx*1.04:d.rx))}),turn=(()=>{let s=0;for(let i=0;i<n;i++){let e=ang[(i+1)%n]-ang[i];while(e>Math.PI)e-=2*Math.PI;while(e<-Math.PI)e+=2*Math.PI;s+=e}return Math.sign(s)})(),A=[ang[0]];for(let i=1;i<n;i++){let e=ang[i]-ang[i-1];while(e>Math.PI)e-=2*Math.PI;while(e<-Math.PI)e+=2*Math.PI;A.push(A[i-1]+e)}
  const xr=Math.min(d.rx*1.04,Math.max(...L.map(i=>p.px[i][0]*m))-d.x-1.5)/* the armhole is close: the rings stay inside */,yB=L.map(i=>p.px[i][1]),yu=Math.min(d.up,d.y-Math.min(...yB)-7),yd=Math.min(d.dn,Math.max(...yB)-d.y-1),off=A.reduce((s,v,i)=>s+v-turn*2*Math.PI*i/n,0)/n,xm=2.2;let prev=L,pu=L.map(i=>uvOf.get(i));const tag=S[0].tag,mk=(f,u)=>p.F.push({...S[0],tag:{...tag,ring:1},f,uv:u}),out=new Set(S);p.F=p.F.filter(F=>!out.has(F));
  RINGS[fine].forEach((r,k)=>{const ids=[],us=[],XY=[];for(let i=0;i<n;i++){const g=off+turn*2*Math.PI*i/n,c=Math.cos(g),s=Math.sin(g);XY.push([m*(d.x+(c>0?r:/* on the inner side it reaches the middle, where the two meet */lerp(r,1,.5*r**4))*c*(c>0?xr:Math.min(d.rx/d.apart,d.x-xm))),/* the fullest point lies under the middle, and so do the inner rings */d.y+(1-r)*.10*d.dn+r*s*(s>0?yd:yu)])}
   /* no square may fold over at a corner of the border: its two points step in until it lies flat */if(k<2)for(let t=0,bad=1;bad&&t<30;t++){bad=0;const B=prev.map(i=>p.px[i]),ar=(a,b,c)=>((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))*turn*m,o=[m*d.x,d.y];for(let i=0;i<n;i++){const j=(i+1)%n;if(ar(B[i],B[j],XY[j])<3||ar(B[i],XY[j],XY[i])<3){bad=1;for(const z of[i,j])XY[z]=[lerp(XY[z][0],o[0],.03),lerp(XY[z][1],o[1],.03)]}}}
   for(let i=0;i<n;i++){const q=at(...XY[i]);p.px.push(q.q);ids.push(p.v([q.q[0]/H,(FLOOR-q.q[1])/H,q.q[2]/H],q.W));us.push(q.uv)}
   for(let i=0;i<n;i++){const j=(i+1)%n;mk([prev[i],prev[j],ids[j],ids[i]],[pu[i],pu[j],us[j],us[i]])}prev=ids;pu=us});
  // the front closes on one point that lies on the curve like the rest
  {const q=at(m*d.x,d.y+.10*d.dn);p.px.push(q.q);const o=p.v([q.q[0]/H,(FLOOR-q.q[1])/H,q.q[2]/H],q.W);for(let i=0;i<n;i+=2){const f=[i,i+1,(i+2)%n];mk([...f.map(k=>prev[k]),o],[...f.map(k=>pu[k]),q.uv])}}}}
// the way the finished form turns at a point of the front, straight from its curve: the light on it is as smooth as the form itself
const turn=(d,q,w,cloth,thick)=>{const f=(x,y)=>breast(d,x,y,cloth,thick),k=3;if(!(f(q[0],q[1])>0||f(q[0],q[1]-k)>0))return null;const c=v=>clamp(v,-2.2,2.2);return norm([-c((f(q[0]+k,q[1])-f(q[0]-k,q[1]))/(2*k))+.55*(q[0]/w)**3,c((f(q[0],q[1]+k)-f(q[0],q[1]-k))/(2*k)),1])};
const row=(T,t)=>{let i=0;while(i<T.length-2&&T[i+1][0]<t)i++;const a=T[i],b=T[i+1],k=smooth(a[0],b[0],t);return a.map((v,j)=>lerp(v,b[j],k))};
export function field(B){const D=B.D,list=B.forms;if(!list.length)return null;
 const ax={};for(const s of'LR'){ax['A'+s]=[...B.rows.arm[s],...B.rows.hand[s]].map(cen);ax['G'+s]=B.rows.leg[s].map(cen)}
 function cen(r){return r.reduce((a,p)=>a.map((v,i)=>v+p[i]/r.length),[0,0,0])}
 const limb=(A,p,T,m,amt,o)=>{let best=1e9,t=0,c=null,d=null;for(let i=0;i<A.length-1;i++){const e=sub(A[i+1],A[i]),L=dot(e,e)||1,u=(dot(sub(p,A[i]),e))/L,k=clamp(u,i?0:-.5,1),q=add(A[i],mul(e,k)),r=Math.hypot(...sub(p,q));if(r<best){best=r;t=i+k;c=q;d=norm(e)}}
  const v=sub(p,c),l=Math.hypot(...v);if(l<6)return;const[,f,b,ou,inn]=row(T,t),z=v[2]/l,x=norm(cross(d,[0,0,1])),side=dot(v,x)/l*(x[0]*m>0?1:-1),k=amt*((z>0?f:b)*z*z+(side>0?ou:inn)*side*side);for(let i=0;i<3;i++)o[i]+=v[i]/l*k};
 // each breast is one round form with its own fullest point low on the chest: long slope above, full turn below.
 // Cloth bridges the hollow between them instead of sinking into it
 const bu=B.dome,/* what is worn over a blouse has few squares: it goes round the breast a little wider and further out, so that its flat faces clear the curve */wide=bu?.her&&{...bu,rx:bu.rx*1.10,up:bu.up*1.12,dn:bu.dn*1.14,h:bu.h*1.05+5+7*bu.z},dome=(p,cloth,over,thick)=>{if(!bu||p[2]<-10)return 0;if(bu.her)return breast(over&&bu.h>4?wide:bu,p[0],p[1],cloth,thick);let x=Math.abs(p[0]),dx=x-bu.x;if(dx<0)dx*=cloth?.35:bu.apart||.8;const dy=p[1]-bu.y,e=(dx/(dx>0?bu.rx*1.12:bu.rx))**2+(dy/(dy>0?bu.dn:bu.up))**2;if(e>=1)return 0;return bu.h*(1-e)**(dy>0?.6:.6)};
 const L=list.map(([n,a])=>[FORMS[n],a,FORMS[n].lumps(D)]);
 return(p,W,cloth,over,thick)=>{const o=[0,0,0],g={T:0,H:0,HG:0,TH:0},lm={};for(const b in W){for(const k in g)if(G[k].test(b))g[k]+=W[b];const q=/^(UpperArm|Forearm|Thigh|Shin)([LR])$/.exec(b);if(q){const k=(q[1][0]=='U'||q[1][0]=='F'?'A':'G')+q[2];lm[k]=(lm[k]||0)+W[b]}}
  for(const[F,amt,U]of L){for(const k in lm)limb(ax[k],p,k[0]=='A'?F.arm:F.leg,k[1]=='L'?1:-1,amt*lm[k],o);
   for(const[gr,c,r,d,h]of U){if(!g[gr])continue;for(const m of c[0]?[1,-1]:[1]){const e=((p[0]-m*c[0])/r[0])**2+((p[1]-c[1])/r[1])**2+((p[2]-c[2])/r[2])**2;if(e>=1)continue;const k=(1-e)**2*h*amt*Math.min(1,g[gr])/Math.hypot(...d);o[0]+=m*d[0]*k;o[1]+=d[1]*k;o[2]+=d[2]*k}}}
  if(g.T&&bu){const k=dome(p,cloth,over,thick)*Math.min(1,g.T);if(k&&bu.her){/* weight: it sinks a little over the fold */o[2]+=k*.97;o[0]+=Math.sign(p[0])*k*lerp(.13,.17,bu.z)*smooth(0,bu.x,Math.abs(p[0]));o[1]+=k*lerp(.03,.06,bu.z)}else if(k){o[2]+=k*.97;o[0]+=Math.sign(p[0])*k*.16*smooth(0,bu.x,Math.abs(p[0]));o[1]+=k*.05}}
  return o}}
// comic shadow for sculpted bodies: instead of one tone per small quad, the edge of the light is traced across the
// surface and painted into the texture as a clean shape. Returns the patches of every chart: [corners in the chart, light at each]
const SUN=norm([-.42,.62,.66]);
// the arm of the grown woman is lit as a clean form: one edge runs along its inner side from the armpit to the wrist, and breaks at the elbow, where
// the fold in front and the point behind turn. Straight from the place of a point around the arm, so no small face can make it jagged
const armLight=arm=>{const ax={};for(const s of'LR')ax[s]=arm[s].map(r=>r.reduce((a,p)=>a.map((v,i)=>v+p[i]/r.length),[0,0,0]));return(q,m)=>{const A=ax[m>0?'L':'R'];let bd=1e9,t=0,c=null,d=null;for(let i=0;i<A.length-1;i++){const e=sub(A[i+1],A[i]),u=dot(sub(q,A[i]),e)/dot(e,e),k=clamp(u,i?0:-.8,i==A.length-2?1.4:1),o=add(A[i],mul(e,k)),r=Math.hypot(...sub(q,o));if(r<bd){bd=r;t=i+k;c=o;d=norm(e)}}
 const v=sub(q,c),l=Math.hypot(...v)||1,x=norm(cross(d,[0,0,1])),side=dot(v,x)/l*(x[0]*m>0?1:-1),z=v[2]/l,bend=z>0?Math.max(0,1-Math.abs(t-3.05)/.62)*.5:Math.max(0,1-Math.abs(t-3.45)/.55)*.42;return{t,l:clamp(.02+(side+.34-bend*(1-Math.abs(side)*.4))*.5,-.18,.5)}}};
export function cel(parts,charts,dome,crotch,man,drawn,thick,w_=95,arm){const lit=dome?.her&&arm&&armLight(arm);for(const p of parts){const plate=/* her breastplate is one curve and takes one even light */dome?.her&&p.name=='Peto'&&p.mat=='metal';if(p.mat!='piel'&&p.mat!='tela'&&!plate||p.name=='Cabello')continue;let N=p.normals();
  // neighbours are averaged twice, so small bumps do not break the shape
  const near=p.P.map(()=>new Set());for(const{f}of p.F)f.forEach((a,i)=>{near[a].add(f[(i+1)%4]);near[f[(i+1)%4]].add(a)});for(let k=dome?.her&&/^(Cuerpo|Torso|Vestido)$/.test(p.name)?0:0;k<2;k++)N=N.map((n,i)=>{let s=mul(n,2);for(const j of near[i])s=add(s,N[j]);const l=Math.hypot(...s);return l>1e-9?mul(s,1/l):n});
  const at=N.map(n=>n[0]*SUN[0]+n[1]*SUN[1]+(n[2]<0?-n[2]*.8:n[2])*SUN[2]);
  // between the thighs the shade climbs to a point instead of ending in a square step across the seat
  if((dome?.her||man)&&/^(Cuerpo|Pantalón)$/.test(p.name))p.P.forEach((q,i)=>{const y=FLOOR-q[1]*H,x=Math.abs(q[0]*H),c=crotch;if(q[2]<0&&y>c-70&&y<c+130)at[i]+=.7*(1-smooth(c-10,c+120,y))*smooth(8,46,x)*(1-smooth(80,110,x))});
  // the shade of the arm tapers off at the wrist: the hand has its own drawing
  if(p.mat=='piel')p.W.forEach((w,i)=>{if(((w.HandL||0)+(w.HandR||0))>.3)at[i]=Math.max(at[i],.4);else/* and only a real turn away from the light shows on the forearm */at[i]+=.14*((w.ForearmL||0)+(w.ForearmR||0))+(man?.13*((w.UpperArmL||0)+(w.UpperArmR||0))*(/* the outside of the arm stays clean */1+1.6*smooth(.35,.85,Math.abs(N[i][0]))*(q0=>q0*N[i][0]>0?1:0)(p.P[i][0])):0)});
  // seen from the side her leg and flank stay in the light too, as on the sheets: only the plane that turns to the back takes shade
  if(drawn&&p.mat=='piel')p.W.forEach((w,i)=>{const n=N[i],o=n[0]*Math.sign(p.P[i][0]),l=(w.ThighL||0)+(w.ThighR||0)+(w.ShinL||0)+(w.ShinR||0)+(w.FootL||0)+(w.FootR||0)+(w.ToesL||0)+(w.ToesR||0)+(w.Hips||0)+(w.Spine||0)+.6*(w.Chest||0);if(l>.4&&o>.3)at[i]=Math.max(at[i],lerp(at[i],.24-.13*((w.ShinL||0)+(w.ShinR||0))+.14*((w.FootL||0)+(w.FootR||0))+.62*n[2],smooth(.3,.55,o)))});
  // an arm that hangs almost straight keeps its outside in the light
  if(drawn)p.W.forEach((w,i)=>{const o=N[i][0]*Math.sign(p.P[i][0]);if((w.UpperArmL||0)+(w.UpperArmR||0)+(w.ForearmL||0)+(w.ForearmR||0)>.5&&o>0)at[i]=Math.max(at[i],.3*smooth(.2,.5,o)+at[i]*(1-smooth(.2,.5,o)))});
  // the light comes from above: what turns down under the fullest line goes into shade, by the turn of the mesh itself
  if(dome?.her&&/^(Cuerpo|Torso|Vestido|Peto)$/.test(p.name))p.px.forEach((q,i)=>{if(q[2]<=0||!((p.W[i].Chest||0)>.4)||p.W[i].UpperArmL||p.W[i].UpperArmR)return;const n=turn(dome,q,w_,/* the underwear is painted on the skin, and takes the light as a cloth does */true,p.name=='Peto'||p.name=='Torso'&&thick);if(n)at[i]=n[0]*SUN[0]*(p.mat=='piel'?.3:1)+n[1]*SUN[1]+n[2]*SUN[2]-.22*smooth(.10,.62,-n[1]);/* one clean tone in front */if(n)at[i]=Math.max(at[i],lerp(-.20,-.6,smooth(.45,.8,Math.abs(n[0]))))});
  if(lit&&p.mat!='metal')p.W.forEach((w,i)=>{const k=(w.UpperArmL||0)+(w.UpperArmR||0)+(w.ForearmL||0)+(w.ForearmR||0)+(w.HandL||0)+(w.HandR||0);if(k<.3||p.mat=='piel'&&(w.HandL||w.HandR||0)>.9)return;const q=[p.P[i][0]*H,FLOOR-p.P[i][1]*H,p.P[i][2]*H],r=lit(q,Math.sign(q[0])),a=p.mat=='tela'?r.l+.08:r.l;at[i]=lerp(p.mat=='piel'?Math.max(at[i],.12):at[i],a,smooth(.3,.7,k))});if(lit&&p.mat!='metal'){/* the light of the chest and that of the arm meet in one even slope at the armhole */const K=p.W.map(w=>w.Chest>.1?(w.UpperArmL||0)+(w.UpperArmR||0):0),S=K.map((k,i)=>k>.02&&k<.6?i:-1).filter(i=>i>=0);if(p.mat=='piel')for(const i of S)at[i]=.15;else for(const i of S.sort((a,b)=>K[a]-K[b])){const L=[...near[i]].filter(j=>K[j]<K[i]-.01);if(L.length)at[i]=L.reduce((s,j)=>s+at[j],0)/L.length}}
  if(dome&&/^(Cuerpo|Torso|Vestido)$/.test(p.name))for(const F of p.F)if(/_f$/.test(F.chart)&&!F.tag?.sleeve&&F.f.every(i=>(p.W[i].Chest||0)>.5)&&charts[F.chart])charts[F.chart].bust=dome;
  for(const F of p.F){const c=charts[F.chart],q=F.tag||{};if(!c||c.strip||q.plano||q.facet||drawn===2&&(p.name=='Calcetas'||/^brazo/.test(F.chart)||q.z=='brazo')||q.inside||q.rim||q.z=='cabeza'||q.z=='oreja'||q.z=='papada'||q.own||q.z=='mano'||q.mask||q.glow)continue;F.cel=1;if(man>1||drawn===2&&p.mat=='piel')c.soft=1;if(lit&&/^brazo/.test(F.chart))c.wide=1;(c.cel??=[]).push([F.uv.map(u=>[...u]),F.f.map(i=>at[i]),plate?'metal':p.mat])}}}
const below=(P,L,t)=>{const o=[];P.forEach((a,i)=>{const j=(i+1)%P.length,b=P[j],x=L[i]-t,y=L[j]-t;if(x<0)o.push(a);if(x<0!=y<0)o.push([lerp(a[0],b[0],x/(x-y)),lerp(a[1],b[1],x/(x-y))])});return o};
// a crescent under each breast: outer edge follows the form, inner edge is the same curve moved up and in
const crescent=(x,d,cloth)=>{if(d.h<8)return;if(d.her)/* her form is in the mesh and the light on it is traced from it: nothing is drawn over it */return;if(d.her&&cloth){/* cloth: a bowed shade under each, thickest below the middle and thin where it climbs between them, and two soft pulls from one to the other */
 const t=clamp((d.h-8)/40),bow=(rx,ry,th,a0,a1,cy)=>{for(const m of[1,-1]){const P=[],n=14,at=(i,o)=>{const a=lerp(a0,a1,i/n)*Math.PI;return[m*(d.x*1.01+Math.cos(a)*rx),cy+Math.sin(a)*(ry-o)]};for(let i=0;i<=n;i++)P.push(at(i,0));for(let i=n;i>=0;i--)P.push(at(i,th*Math.sin(Math.PI*i/n)));x.beginPath();P.forEach((q,i)=>x[i?'lineTo':'moveTo'](...q));x.closePath();x.fill()}};
 x.save();x.globalCompositeOperation='multiply';x.fillStyle='#d9d1da';bow(d.rx*.90,d.dn*.96,lerp(12,24,t),.06,1.02,d.y+2);x.fillStyle='#cfc5d2';bow(d.rx*.84,d.dn*.97,lerp(5,10,t),.14,.93,d.y+2);
 x.fillStyle='#d6cdd8';for(const[y,s]of[[-.10,1],[.16,.8]]){const Y=d.y+d.dn*y,w=d.x*.52*s,g=2.2+2.6*t,b=3+3*t;x.beginPath();x.moveTo(-w,Y-b);x.quadraticCurveTo(0,Y+b,w,Y-b);x.quadraticCurveTo(0,Y+b+g,-w,Y-b);x.fill()}x.restore();return}const t=Math.min(1,d.h/30);x.save();x.globalCompositeOperation='multiply';x.fillStyle='#d3c3c4';for(const m of[1,-1]){/* on the ringed chest the fold is already in the form: the paint only follows it, clear of the middle */const H_=d.her,cx=m*d.x*1.02,rx=d.rx*.88,ry=d.dn*(H_?.92:.80),cy=d.y+(H_?5:3),A0=H_?.05:-.06,A1=H_?.86:1.02,P=[];for(let i=0;i<=12;i++){const a=lerp(A0,A1,i/12)*Math.PI;P.push([cx+m*Math.cos(a)*rx,cy+Math.sin(a)*ry])}for(let i=12;i>=0;i--){const a=lerp(A0,A1,i/12)*Math.PI;P.push([cx+m*Math.cos(a)*rx-m*3*t,cy+Math.sin(a)*(ry-(4+9*t)*Math.max(0,Math.sin(a)))])}x.beginPath();P.forEach((q,i)=>x[i?'lineTo':'moveTo'](...q));x.fill()}x.restore()};
// the shade of the skin leans to red, and to its own side on green and blue peoples
export const skinTint=(c,stone)=>{if(typeof stone=='string')return stone;const v=c?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):[1,0,0];const t=v[2]>=v[0]?'#b8bed8':v[1]>=v[0]?'#b9d0b8':'#d9bcb4',g=stone?1:c?grey(c):0;/* stone has no blood in its shade */return g?'#'+[1,3,5].map((i,k)=>Math.round(lerp(parseInt(t.slice(i,i+2),16),[193,192,198][k],g)).toString(16).padStart(2,'0')).join(''):t};
export function celPaint(x,list,bust,skin,soft,wide,stone){/* narrow patches of the arm need more, or their edge shows as a pale streak */const G_=soft?1.1:.5;if(bust)crescent(x,bust,list?.[0]?.[2]=='tela');if(!list)return;x.save();x.globalCompositeOperation='multiply';for(const[mat,t,col]of[...(soft?/* two faint steps in place of a hard one: his planes are painted */[['piel',.04,'#f1e7e3'],['piel',-.24,'#ecdfda']]:[['piel',.02,skinTint(skin,stone)]]),['tela',.10,'#cdc7d0'],['tela',-.22,'#d6d0d8'],['metal',.10,'#ccd0d6'],['metal',-.22,'#d0d4da']]){if(mat=='metal'&&list[0][2]!=mat)continue;x.beginPath();for(const[P,L,m]of list){if(m!=mat)continue;const cx=(P[0][0]+P[2][0])/2,cy=(P[0][1]+P[2][1])/2,g=below(P,L,t);if(g.length<3)continue;if(wide&&g.length==3&&Math.abs((g[1][0]-g[0][0])*(g[2][1]-g[0][1])-(g[2][0]-g[0][0])*(g[1][1]-g[0][1]))<24)continue;
   // grown by a hair so no light line shows between patches, and always wound the same way
   let s=0;g.forEach((a,i)=>{const b=g[(i+1)%g.length];s+=a[0]*b[1]-b[0]*a[1]});if(s<0)g.reverse();if(wide){const n=g.map((a,i)=>{const b=g[(i+1)%g.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return l>.01?[(b[1]-a[1])/l,(a[0]-b[0])/l]:[0,0]}),q=g.map((a,i)=>{const u=n[(i+g.length-1)%g.length],v=n[i];return[a[0]+(u[0]+v[0])*1.3,a[1]+(u[1]+v[1])*1.3]});q.forEach((a,i)=>x[i?'lineTo':'moveTo'](...a));x.closePath();continue}g.forEach((a,i)=>{const d=Math.hypot(a[0]-cx,a[1]-cy)||1;x[i?'lineTo':'moveTo'](a[0]+(a[0]-cx)/d*G_,a[1]+(a[1]-cy)/d*G_)});x.closePath()}x.fillStyle=col;x.fill()}x.restore()}
export function sculpt(parts,B){const fd=field(B);if(!fd)return;const curve=B.forms.reduce((s,[n,a])=>s+FORMS[n].curve*a,0)||.8,lite=B.forms.reduce((s,[n,a])=>s+(FORMS[n].lite?a:0),0)>=.5;
 for(const p of parts){if(/^(Arma|Escudo|Cabello|cordon_cintura)$/.test(p.name))continue;if(!p.plain&&/piel|tela|metal/.test(p.mat)&&p.px&&(p.F.length>30||p.W.some(w=>(w.Chest||0)>.5)&&p.F.length>11&&/^(Peto|Poncho|Capelina|Capa)/.test(p.name))&&!/bota/i.test(p.name)&&(!p.inkW||p==B.part))lite?split(p,curve,58*/* longer legs are not cut more often */Math.max(1,B.forms.reduce((s,[n,a])=>s+FORMS[n].legs*a,0)),/* the hair shell lies on the plain head */p==B.part&&!parts.some(q=>q.name=='Cabello')):refine(p,curve);}
 const full=/* a rich outfit keeps to its measure with one loop less */parts.reduce((n,p)=>n+p.F.length,0)>4780;
 for(const p of parts){if(/^(Arma|Escudo|Cabello|cordon_cintura)$/.test(p.name))continue;
  if(B.dome?.her&&B.dome.h>4&&/^(Cuerpo|Torso|Vestido|Peto)$/.test(p.name)){const on=q=>parts.some(o=>q.test(o.name)&&o.W.some(w=>(w.Chest||0)>.5));rings(p,B.dome,p.name=='Peto'?3:/* under a plate or a coat */p.name!='Cuerpo'&&on(/^Peto$/)?2:p.name!='Cuerpo'&&on(/^(Saco|Abrigo)$/)?3:p.name!='Cuerpo'&&on(/^Chaqueta$/)||p.name=='Cuerpo'&&on(/^(Torso|Vestido)$/)||full?4:5)}
  // skin under a tight sleeve is dropped down to the hem: what is not seen is not there, so it cannot poke through
  if(p==B.part&&B.hideArm){const A=B.rows.arm,at=q=>{const s=q[0]>0?'L':'R',C=A[s].map(r=>r.reduce((a,v)=>a.map((x,i)=>x+v[i]/r.length),[0,0,0]));let b=1e9,t=9;for(let i=0;i<C.length-1;i++){const e=sub(C[i+1],C[i]),u=clamp(dot(sub(q,C[i]),e)/dot(e,e),0,1),d=Math.hypot(...sub(q,add(C[i],mul(e,u))));if(d<b){b=d;t=i+u}}return t};p.F=p.F.filter(F=>F.tag?.z!='brazo'||F.f.some(i=>at([p.P[i][0]*H,FLOOR-p.P[i][1]*H,p.P[i][2]*H])>B.hideArm))}
  // a poncho hangs from the bust with air behind it
  const hang=/^Poncho/.test(p.name)&&B.D.torso[2];if(hang)p.P.forEach(q=>{const x=q[0]*H,y=FLOOR-q[1]*H;if(q[2]>0)q[2]+=(B.fem?20:16)*Math.exp(-(((y-hang[0]+15)/75)**2)-(x/125)**4)/H});
  const lin=new Set();/* the lining stays with the blouse, or it would come out through its own cloth */if(B.dome?.her)for(const F of p.F)if(F.tag?.inside)for(const i of F.f)lin.add(i);for(const F of p.F)if(!F.tag?.inside)for(const i of F.f)lin.delete(i);
  /* a brooch is one hard piece: it comes forward whole, or its stone would sink into the plate */if(B.dome?.her&&p.name=='broche'){const d=Math.max(...p.P.map((q,i)=>fd([q[0]*H,FLOOR-q[1]*H,q[2]*H],p.W[i],true,true)[2]))*.6;for(const q of p.P)q[2]+=d/H;continue}
  p.P.forEach((q,i)=>{const o=fd([q[0]*H,FLOOR-q[1]*H,q[2]*H],p.W[i],p.mat!='piel'&&(p.name=='Torso'&&B.neckY||true),p.mat!='piel'&&!lin.has(i)&&!/^(Torso|Vestido)$/.test(p.name),p.mat!='piel'&&!lin.has(i)&&(/^(Torso|Vestido)$/.test(p.name)?B.thick&&p.name=='Torso':/^(Peto|Saco|Abrigo|Capa|Poncho|Capelina|Tabardo)/.test(p.name)));q[0]+=o[0]/H;q[1]-=o[1]/H;q[2]+=o[2]/H});if(B.dome?.her&&/^(Cuerpo|Torso|Vestido)$/.test(p.name))thinInk(p,B.dome)}}
// the drawn outline is a shell around the form: in a hollow, as under the breast or at the armhole, it would cut through the cloth
// and show as a black splinter. There it thins out; the outline of the figure itself is never hollow and keeps its line
function thinInk(p,d){const N=p.normals(),near=p.P.map(()=>new Set());for(const{f}of p.F)f.forEach((a,i)=>{near[a].add(f[(i+1)%4]);near[f[(i+1)%4]].add(a)});const w=p.P.map((_,i)=>p.inkW?.[i]??1),/* the armhole, where the breast ends in a wall beside the arm */ch=p.P.map(()=>new Set());for(const F of p.F)for(const i of F.f)ch[i].add(F.chart);const arm=ch.map(c=>c.size>1&&[...c].every(k=>/_f$/.test(k)));
 const B_=d.x+d.rx*1.35,seamB=ch.map(c=>c.size>1&&[...c].every(k=>/_b$/.test(k))),nearB=new Set();seamB.forEach((v,i)=>{if(v){nearB.add(i);for(const j of near[i]){nearB.add(j);for(const k of near[j])nearB.add(k)}}});p.P.forEach((q,i)=>{const y=FLOOR-q[1]*H;if(d.her&&near[i].size&&(y<d.top+22||q[2]<0&&y<d.low+40&&nearB.has(i))){/* between collar and shoulder the cloth is a little hollow */let h=0;for(const j of near[i]){const e=sub(p.P[j],q);h=Math.max(h,dot(e,N[i])/(Math.hypot(...e)||1))}w[i]*=q[2]<0&&y>d.top+4&&Math.abs(q[0]*H)<B_?-.25:lerp(1,-.25,smooth(.03,.15,h));return}if(y<d.top-30||y>d.low+24||q[2]<-.02||!near[i].size)return;const x=Math.abs(q[0]*H),e1=(y-d.y)/(y>d.y?d.dn:d.up),mid=Math.abs(e1)<(d.her?1.12:1.15)?1-(d.her?/* a narrower valley: the shell has to go from a wider strip */smooth(d.x*.52,d.x*.86,x):smooth(d.x*.30,d.x*.62,x)):0,side=Math.abs(e1)<(d.her?1.5:1.1)?smooth(...(d.her?[.58,.80]:[.80,.98]),(x-d.x)/d.rx)*(1-smooth(1.5,1.9,(x-d.x)/d.rx)):0;let h=0;for(const j of near[i]){const e=sub(p.P[j],q);h=Math.max(h,dot(e,N[i])/(Math.hypot(...e)||1))}w[i]*=lerp(1,d.her?-.25:.06,Math.max(mid,side*.9,Math.abs(e1)<1.2?arm[i]?1:[...near[i]].some(j=>arm[j])?.75:0:0,smooth(.12,.34,h)))});p.inkW=w}

