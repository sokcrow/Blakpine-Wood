// face.js — the living face: eyes, brows and mouth as thin flat-colour layers lying on the head, drawn with the same curves as the painted face.
// rig(ch) -> {I, C, n, at(state, out)}: fixed triangles whose vertices follow a state (gaze, lids, brows, mouth). Used by the viewer and as GLB morph targets.
import {EYES,BROWS,FROWN} from './eyes.js';
import {irisLayers,coat,browTint} from './ojos.js';
import {sheetEye,SCLERA,SCLERA_SHADE,LIGHT,LID} from './lamina.js';
import {lerp,clamp} from './mesh.js';
import {tone,lum,skinShadow} from './paint.js';
const PI=Math.PI,H=1354;
// ---------- state. o lids open 1..0 (0 left, 1 right), cl where they meet (0 at the top edge, 1 at the bottom), wide, low (lower lid up), ang (+ angry, - sad lid),
// ir iris size, by/ba/bi brow lift, tilt, pinch (+ba inner end down), mouth: w half width, c corner, u upper and l lower curve, sk skew, wv wave, th teeth, tg tongue
const EYE0={lx:0,ly:0,o0:1,o1:1,cl:.8,wide:0,low:0,ang:0,ir:1,by0:0,by1:0,ba:0,bi:0,blush:0,tear:0};
export const MOUTHS={linea:{w:10,c:0,u:.8,l:.8},sonrisa:{w:15,c:-3,u:1.6,l:1.6},seria:{w:10,c:1.4,u:-1.4,l:-1.4},abierta:{w:12,c:-3,u:-1.5,l:9},ninguna:{w:0,c:0,u:0,l:0}};
const M=(w,c,u,l,x={})=>({w,c,u,l,sk:0,wv:0,th:0,tg:1,...x});
export const EXPRESSIONS={
 neutral:{n:'Neutral'},
 feliz:{n:'Feliz',low:.42,by0:-3,by1:-3,ba:-.05,m:M(15,-4.5,-1.5,11,{th:1})},
 risa:{n:'Risa',o0:0,o1:0,cl:.14,by0:-6,by1:-6,ba:-.08,blush:.6,m:M(17,-6,-3,18,{th:1})},
 guino:{n:'Guiño',o1:0,cl:.3,low:.12,by0:-4,by1:2,m:M(14,-3.5,1,5,{sk:-1.6})},
 enojo:{n:'Enojo',ang:1,low:.22,by0:5,by1:5,ba:.2,bi:3,ir:.92,m:M(14,4.5,-4,5.5,{th:1.9,tg:0})},
 triste:{n:'Triste',ang:-.85,o0:.84,o1:.84,by0:-2,by1:-2,ba:-.24,bi:3,ly:-.3,tear:1,m:M(9,3,-2,-2)},
 sorpresa:{n:'Sorpresa',wide:1,ir:.76,by0:-9,by1:-9,ba:-.04,m:M(7,1,-4,13)},
 pena:{n:'Pena',o0:.86,o1:.86,ang:-.45,by0:-3,by1:-3,ba:-.2,bi:2,lx:.55,ly:-.45,blush:1,m:M(9,0,.5,.5,{wv:1.5})},
 sueno:{n:'Sueño',o0:.36,o1:.36,cl:.86,by0:-3,by1:-3,ba:-.08,ly:-.35,m:M(6,0,-3,6,{tg:0})},
 dolor:{n:'Dolor',o0:.1,o1:.52,cl:.62,low:.3,ang:.5,by0:5,by1:3,ba:.13,bi:4,m:M(15,1,-3.5,6.5,{th:2.1,tg:0,wv:.9})},
 burla:{n:'Burla',o0:.66,o1:.66,cl:.85,low:.25,by0:-6,by1:3,ba:.05,lx:-.3,m:M(13,-2,1.5,3.4,{sk:-3.4})}};
export const mouthOf=f=>({...M(0,0,0,0),...(f.fangs&&f.mouth=='abierta'?{w:17,c:6,u:-8,l:13,th:1.3}:MOUTHS[f.mouth]||MOUTHS.linea)});
// full state of an expression for one face; k 0..1 how strong
export function stateOf(f,name,k=1){const e=EXPRESSIONS[name]||{},s={},m0=mouthOf(f);for(const q in EYE0)s[q]=lerp(EYE0[q],e[q]??EYE0[q],k);s.m={};const m1=e.m||m0;for(const q in m0)s.m[q]=lerp(m0[q],m1[q],k);return s}
// how far a jaw with its own bone drops for a mouth, in radians
export const jawOf=s=>clamp((s.m.l-s.m.u-.4)/21)*.46;
export function mixState(a,b,k){const s={m:{}};for(const q in EYE0)s[q]=lerp(a[q],b[q],k);for(const q in a.m)s.m[q]=lerp(a.m[q],b.m[q],k);return s}
// gaze and blink go on top of any expression; a blink always closes near the lower lid
export function withLife(s,{lx=0,ly=0,b0=0,b1=0}){const c=Math.max(b0*s.o0,b1*s.o1);return{...s,lx:clamp(s.lx+lx,-1,1),ly:clamp(s.ly+ly,-1,1),o0:s.o0*(1-b0),o1:s.o1*(1-b1),cl:lerp(s.cl,.8,c)}}
// ---------- outlines
function flat(d){const out=[];let c=[],p=[0,0];const T=d.match(/[MLCQHVZ]|-?\d*\.?\d+/g);let i=0,k='';const n=()=>+T[i++];
 while(i<T.length){if(/[A-Z]/.test(T[i]))k=T[i++];if(k=='Z'){if(c.length)out.push(c);c=[];continue}if(k=='M'){if(c.length)out.push(c);p=[n(),n()];c=[p];k='L';continue}
  if(k=='L')c.push(p=[n(),n()]);else if(k=='H')c.push(p=[n(),p[1]]);else if(k=='V')c.push(p=[p[0],n()]);
  else{const q=k=='C'?[p,[n(),n()],[n(),n()],[n(),n()]]:(()=>{const a=[n(),n()],b=[n(),n()];return[p,[0,1].map(j=>p[j]+(a[j]-p[j])*2/3),[0,1].map(j=>b[j]+(a[j]-b[j])*2/3),b]})(),L=Math.hypot(q[3][0]-q[0][0],q[3][1]-q[0][1]),N=Math.max(3,Math.ceil(L/4));for(let j=1;j<=N;j++)c.push(bez(q,j/N));p=q[3]}}
 if(c.length)out.push(c);return out}
const bez=([a,b,c,d],t)=>{const u=1-t;return[0,1].map(i=>u*u*u*a[i]+3*u*u*t*b[i]+3*u*t*t*c[i]+t*t*t*d[i])};
// drop points that add less than e to the outline
function thin(P,e=.22){const go=(a,b)=>{let m=0,k=0;const[x,y]=P[a],dx=P[b][0]-x,dy=P[b][1]-y,l=Math.hypot(dx,dy)||1e-9;for(let i=a+1;i<b;i++){const d=Math.abs((P[i][0]-x)*dy-(P[i][1]-y)*dx)/l;if(d>m){m=d;k=i}}return m>e?[...go(a,k),...go(k,b)]:[P[a]]};
 P=P.filter((p,i)=>{const q=P[(i+1)%P.length];return Math.hypot(p[0]-q[0],p[1]-q[1])>.05});if(P.length<6)return P;const h=P.length>>1;const r=go(0,h);P=[...P.slice(h),P[0]];return[...r,...go(0,P.length-1)]}
const area=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-q[0]*p[1]},0);
function ears(P){const T=[],ix=P.map((_,i)=>i);if(area(P)<0)ix.reverse();const cr=(a,b,c)=>(P[b][0]-P[a][0])*(P[c][1]-P[a][1])-(P[b][1]-P[a][1])*(P[c][0]-P[a][0]);
 while(ix.length>3){let best=-1,q=-1;for(let i=0;i<ix.length;i++){const a=ix[(i+ix.length-1)%ix.length],b=ix[i],c=ix[(i+1)%ix.length],s=cr(a,b,c);if(s<=0)continue;if(ix.some(k=>k!=a&&k!=b&&k!=c&&cr(a,b,k)>=0&&cr(b,c,k)>=0&&cr(c,a,k)>=0))continue;const l=Math.hypot(P[a][0]-P[c][0],P[a][1]-P[c][1]);if(best<0||l<q){best=i;q=l}}
  if(best<0)best=0;const n=ix.length;T.push([ix[(best+n-1)%n],ix[best],ix[(best+1)%n]]);ix.splice(best,1)}T.push(ix);return T}
// split long edges so the layer can follow the facets of the head
function fine(P,T,L){P=[...P];for(let r=0;r<6;r++){const mid=new Map(),cut=(a,b)=>{if(Math.hypot(P[a][0]-P[b][0],P[a][1]-P[b][1])<=L)return-1;const k=a<b?a*1e5+b:b*1e5+a;if(!mid.has(k)){mid.set(k,P.length);P.push(P[a].map((v,i)=>(v+P[b][i])/2))}return mid.get(k)},o=[];
  for(const[a,b,c]of T){const x=cut(a,b),y=cut(b,c),z=cut(c,a),n=(x>=0)+(y>=0)+(z>=0);if(!n)o.push([a,b,c]);else if(n==3)o.push([a,x,z],[x,b,y],[z,y,c],[x,y,z]);else if(n==2){const[p,q,s,u,v]=x<0?[c,a,b,z,y]:y<0?[a,b,c,x,z]:[b,c,a,y,x];/* p is the corner between both cut edges */o.push([p,u,v],[u,q,s],[u,s,v])}else{const[p,q,s,u]=x>=0?[a,b,c,x]:y>=0?[b,c,a,y]:[c,a,b,z];o.push([p,u,s],[u,q,s])}}
  T=o;if(!mid.size)break}return[P,T]}
const ell=(x,y,a,b,n=22)=>Array.from({length:n},(_,i)=>[x+Math.cos(i/n*2*PI)*a,y+Math.sin(i/n*2*PI)*b]);
// a pen stroke as a closed outline, pointed enough to look inked
function pen(L,w){const A=[],B=[];L.forEach((p,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=[-(b[1]-a[1])/l*w/2,(b[0]-a[0])/l*w/2],e=i==0||i==L.length-1?.55:1;A.push([p[0]+n[0]*e,p[1]+n[1]*e]);B.push([p[0]-n[0]*e,p[1]-n[1]*e])});return[...A,...B.reverse()]}
// ---------- height of the front of the head, on a 2 px table
function relief(tris,exact){const x0=-100,y0=120,s=2,w=101,h=96,Z=new Float32Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=x0+i*s,y=y0+j*s;let best=1e9,z=0;for(const[a,b,c]of tris){const d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(d)<1e-6)continue;let u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d,t=1-u-v;const out=Math.max(0,-u,-v,-t);if(out<best||!out){u=Math.max(0,u);v=Math.max(0,v);t=Math.max(0,t);const k=u+v+t;const q=(u*a[2]+v*b[2]+t*c[2])/k;z=best==0&&!out?Math.max(z,q):q;best=out}}Z[j*w+i]=z}
 // the layers ride on a softened relief that never goes under the skin, so they do not cross each other at the edges of the facets
 const blur=(A,r)=>{for(const[dx,dy]of[[1,0],[0,1]]){const B=new Float32Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){let t=0;for(let k=-r;k<=r;k++)t+=A[clamp(j+dy*k,0,h-1)*w+clamp(i+dx*k,0,w-1)];B[j*w+i]=t/(2*r+1)}A=B}return A};
 if(!exact){const S=blur(blur(Z,4),3),up=new Float32Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){let m=0;for(let b=-5;b<=5;b++)for(let a=-5;a<=5;a++){const k=clamp(j+b,0,h-1)*w+clamp(i+a,0,w-1);m=Math.max(m,Z[k]-S[k])}up[j*w+i]=m}const U=blur(up,4);for(let k=0;k<w*h;k++)Z[k]=Math.min(Math.max(Z[k],S[k]+U[k]),Z[k]+1.3)}
 return(x,y)=>{const a=clamp((x-x0)/s,0,w-1.001),b=clamp((y-y0)/s,0,h-1.001),i=a|0,j=b|0,u=a-i,v=b-j,k=j*w+i;return(Z[k]*(1-u)+Z[k+1]*u)*(1-v)+(Z[k+w]*(1-u)+Z[k+w+1]*u)*v}}
// a stout man (Musculoso, Robusto, orc, goliath): short, narrow eyes by default, whatever their shape. The controls start from there, and the eye with its lashes
// always leaves 9% of the width of the face on each side and never meets the other one over the nose
const boxOf=P=>P.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[1e9,1e9,-1e9,-1e9]);
export function stoutEye(f,G){const{half,base,tall,wide}=f.stout,o=G?boxOf(flat(G.o)[0]):[21,185,70,213],l=G?.l?boxOf(flat(G.l).flat()):o,x0=Math.min(o[0],l[0]),x1=Math.max(o[2],l[2]),span=x1-x0,h=o[3]-o[1],W=2*half,IN=7.5,OUT=W*(.5-.09);
 let zx=Math.min(base,W*wide/span),zy=Math.min(base,Math.max(13.5*tall/h,.42));const ir0=clamp(zy/zx*1.18,.72,1);zx*=(f.eyeSize??1)*(f.eyeWidth??1);zy*=(f.eyeSize??1)*(f.eyeHeight??1);zx=Math.min(zx,(OUT-IN)/span,W/3/span);zy=Math.min(zy,W*.24/h);
 /* the middle of the eye goes to the middle of its half, then inside its margins */const lo=IN+(45-x0)*zx,hi=OUT-(x1-45)*zx;return{zx,zy,ir:ir0,ex:clamp(half*.505+(f.eyeSpace??0)*8+(45-(x0+x1)/2)*zx,lo,Math.max(lo,hi)),mid:((o[0]+o[2])/2-45)*zx}}
// where a stout face has the middle of its eye, for whatever rests over it
// the women of the big peoples keep the eyes of a woman, where they always were. The orc woman (fit) has them long and narrow: the middle and the inner corner stay,
// only the part outside the iris is shortened, lashes included, until it leaves 9% of the face free, and the upper lid comes down a quarter over an iris that does not shrink
const legacyX=(f,hw)=>clamp(45+(f.eyeSpace??0)*8,Math.min(5+hw,45),Math.max(80.5-hw,Math.min(45,Math.max(5+hw,80.5-hw))));
export function edgeEye(f,G){const{half,fit}=f.edge,z=f.eyeSize??1,o=G?boxOf(flat(G.o)[0]):[21,185,70,213],l=G?.l?boxOf(flat(G.l).flat()):o,x1=Math.max(o[2],l[2]),OUT=half*.88/* 9% of what shows: her brow and cheeks stand out past the row that is measured */,zy0=z*(f.eyeHeight??1),zy=zy0*(fit?.74:1);let zx=z*(f.eyeWidth??1),ex=legacyX(f,(G?27:32)*zx),piv=(G?.i?.[0]??45)+(G?.i?.[2]??13)*.8,out=1;
 if(fit){const t=()=>(OUT-ex-(piv-45)*zx)/((x1-piv)*zx);out=clamp(t(),.42,1);if(t()<.42)/* a very wide eye gives way as a whole */zx=Math.min(zx,(OUT-ex)/(piv-45+(x1-piv)*.42))}
 const w=x=>x>piv?piv+(x-piv)*out:x;return{zx,zy,ir:1,ex,piv,out,fit,dy:(o[3]-200)*(zy0-zy)/* the lower lid stays */,mid:((o[0]+w(o[2]))/2-45)*zx}}
export const stoutAt=f=>{const G=f.bird?null:(f.eyes!='filoso'||f.lam&&!/^(mujer|chica|infante)$/.test(f.lam))&&sheetEye(f.eyes,f.sheet)||EYES[f.eyes],t=f.edge?edgeEye(f,G):stoutEye(f,G);return t.ex+t.mid}
// f: face of the sheet plus {jaw, fw, chinY, K}; tris: front of the head in sheet pixels; over: painted things that cover the eyes
export function faceRig(f,skin,tris,over=[],mask=null){const Z=relief(tris),Zb=f.crisp&&!mask?relief(tris,1):null,Zm=mask?relief([...tris,...mask]):Z,V=[],C=[],I=[],K=f.K??1,fw=f.fw??1,/* a woman who does not wear the eyes of the sheet keeps hers as they always were */flat_=f.lam&&!(f.lam=='mujer'&&!sheetEye(f.eyes=='filoso'?'':f.eyes)),lash=f.lashColor||(flat_?LID:'#17141a'),girl=/^(chica|infante)$/.test(f.lam),bc=f.browColor||(f.lam=='mujer'?sheetEye(f.brows=='filoso'?'':f.brows)?'#3b2924':'#17141a':f.lam=='infante'?'#7a4c42':girl?'#5f393c':'#17141a'),sq=clamp(f.jaw??0),fem=f.lashes=='largas'||(f.lashes!='cortas'&&sq<.35),sk=skinShadow(skin);
 // one layer: outline (or ready triangles), colour, lift from the skin in pixels, and the rule its points follow
 let onMask=false,onLip=false;const layAll=(P,c,z,rule,T,L=6)=>{if(!P.length)return;if(!T){P=thin(P);if(P.length<3)return;T=ears(P)}[P,T]=fine(P,T,L);const b=V.length;for(const p of P){V.push([p,rule,z,onMask?Zm:onLip&&Zb||Z]);C.push(c)}for(const t of T)I.push(...t.map(i=>i+b))},lay=layAll;
 const paths=(d,c,z,r)=>flat(d).forEach(P=>lay(P,c,z,r)),pens=(d,c,w,z,r)=>flat(d).forEach(P=>{const n=P.length,A=pen(P,w),T=[];for(let i=0;i<n-1;i++)T.push([i,i+1,2*n-2-i],[i,2*n-2-i,2*n-1-i]);lay(A,c,z,r,T)});
 // ---- eyes: same placement as the painted face
 /* an eye read from a sheet comes with its flat bands; that of the men stays on their heads */const lam=n=>(n!='filoso'||f.lam&&!/^(mujer|chica|infante)$/.test(f.lam))&&sheetEye(n,f.sheet)||null,LAM=lam(f.eyes),LAB=lam(f.brows),G=f.bird?null:LAM||EYES[f.eyes],ST=f.bird?null:f.stout?stoutEye(f,G):f.edge?.fit?edgeEye(f,G):null,z=f.eyeSize??1,zx=ST?ST.zx:z*(G?.nu&&f.kid?1.2:1)*(f.eyeWidth??1),zy=ST?ST.zy:z*(G?.nu&&f.kid?1.2:1)*(f.eyeHeight??1)*(sq>.35&&!f.own?(G?.93:.9):1),/* under a lower lid the iris stays round and is cut by it */ik=ST?Math.max(1,zx*ST.ir/zy):1,ikx=ST?ST.ir:1,hw=(G?27:32)*zx,ex=ST?ST.ex:clamp(45+(f.eyeSpace??0)*8,Math.min(5+hw,45),Math.max(80.5-hw,Math.min(45,Math.max(5+hw,80.5-hw)))),NU=G?.nu,ey=200+(ST?.dy||0)-(f.eyeY??0)*8+(NU?{mujer:4,chica:10,infante:20}[f.lam]||0:0),ir=f.irisSize??1;
 const tl={afilado:6,sereno:1,redondo:-1,cansado:-3}[f.eyes]??0,op={afilado:.86,sereno:.92,redondo:1.16,cansado:.66}[f.eyes]??1,t_=y=>213-(213-y)*op,o_=t_(192)-tl;
 const O=f.bird?ell(45,200,f.bird[0]+2.6,f.bird[0]+2.6,16):G?flat(G.o)[0]:flat(`M21 ${t_(203)}C27 ${t_(191)} 40 ${t_(185)} 52 ${t_(185.5)}C60 ${t_(186)} 66 ${o_-2} 70 ${o_}C69 ${t_(203)} 62 211 50 213C38 214 27 211 21 ${t_(203)}Z`)[0];
 const x0=Math.min(...O.map(p=>p[0])),x1=Math.max(...O.map(p=>p[0])),NT=48,Ut=[],Dt=[];for(let i=0;i<=NT;i++){const x=clamp(lerp(x0,x1,i/NT),x0+.02,x1-.02);let u=1e9,d=-1e9;O.forEach((a,j)=>{const b=O[(j+1)%O.length];if((a[0]-x)*(b[0]-x)>0||a[0]==b[0])return;const y=lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]));u=Math.min(u,y);d=Math.max(d,y)});Ut.push(u);Dt.push(d)}
 // the two corners stay where they are
 {const a=(Ut[0]+Dt[0])/2,b=(Ut[NT]+Dt[NT])/2;Ut[0]=Dt[0]=a;Ut[NT]=Dt[NT]=b}
 const tab=(t,x)=>{const a=clamp((x-x0)/(x1-x0))*NT,i=Math.min(NT-1,a|0);return lerp(t[i],t[i+1],a-i)};
 // lids of one side at x: [upper, lower, upper now, lower now]
 const lids=(s,m,x)=>{const u=tab(Ut,x),d=tab(Dt,x),o=m>0?s.o0:s.o1,q=clamp((x-x0)/(x1-x0)),bump=Math.min(1,Math.min(q,1-q)*5),c=lerp(u,d,s.cl);let U=lerp(c,u,o)-s.wide*4.5*bump,D=lerp(c,d,o);D-=s.low*(D-U)*.5*bump*o;const an=s.ang+(f.bird?f.bird[2]:0);U+=o*(D-U)*(an>0?an*.42*(1-q)*Math.min(1,q*7):-an*.46*q*Math.min(1,(1-q)*7));return[u,d,Math.min(U,D),D]};
 const place=(m,p)=>[m*(ex+((ST?.out<1&&p[0]>ST.piv?ST.piv+(p[0]-ST.piv)*ST.out:p[0])-45)*zx),ey+(p[1]-200)*zy];
 const skinof=(m,k)=>(p,s)=>{const[u,d,U,D]=lids(s,m,p[0]),o=m>0?s.o0:s.o1,y=p[1];return place(m,[p[0],k!=null?y+(U-u)*k:y<=u?U+(y-u)*lerp(.6,1,o):y>=d?D+(y-d):U+(y-u)/(d-u)*(D-U)])};
 const inside=(m,g)=>(p,s)=>{const q=g?g(p,s,m):p,x=clamp(q[0],x0,x1),[,,U,D]=lids(s,m,x);return place(m,[x,clamp(q[1],U,D)])};
 for(const m of[1,-1]){onMask=true;const c=m<0&&f.eyeColor2||f.eyeColor,dark=lum(c)<.18,t=(k,g)=>tone(c,dark?k*1.15:k,g),warp=skinof(m),keep=inside(m);
  // iris: moves with the gaze and is cut by the lids; its lights lag a little behind
  const cx=G?G.i[0]:45,cy=G?G.i[1]:t_(199),gaze=lag=>inside(m,(p,s)=>{const k=ir*s.ir;return[cx+(p[0]-cx)*k*ikx+s.lx*m*8.5*lag/Math.sqrt(zx),cy+(p[1]-cy)*k*ik-s.ly*6*lag]}),iris=gaze(1),light=gaze(.82),/* an iris chosen apart takes the place of the one that came with the eye */mine=!f.bird&&(f.iris||NU&&'propio'),heap=()=>{if(f.blank)return;const q=G?G.i:[45,cy,14.1,16.7];for(const l of irisLayers(mine,q,...coat(f,m),{up:tab(Ut,q[0]),m,glow:f.glow,slit:f.slit}))layAll(l.P,l.c,l.z,l.light?light:iris,l.T)};let put_=0;const lay=(P,c,z,r,...a)=>f.blank&&(r===iris||r===light)?0:mine&&(r===iris||r===light)?put_++||heap():layAll(P,c,z,r,...a);
  // a bird: a round eye with a ring of skin, all iris; the lids close over it like anyone's
  if(f.bird){const[r,ring]=f.bird,g=q=>inside(m,(p,s)=>{const k=ir*Math.min(1,s.ir);return[45+(p[0]-45)*k+s.lx*m*3.4*q,200+(p[1]-200)*k-s.ly*3*q]}),a=g(1);lay(ell(45,200,r+6.5,r+6.5,12),ring,.6,p=>place(m,p));lay(O,'#1c1518',1.2,keep);lay(ell(45,200,r-1,r-1,16),t(.66),1.5,a);lay(ell(45,201.5,r-3.4,r-3.4,16),c,1.75,a);lay(ell(45,200+r*.52,r*.52,r*.26,12),t(1.34),1.95,a);lay(ell(45,200,r*.50,r*.50,14),'#15101a',2.15,a);lay(ell(45+r*.30,200-r*.34,r*.22,r*.20,10),'#ffffff',2.5,g(.7));
   {const P=[],T=[],n=14;for(const v of[0,1])for(let i=0;i<=n;i++)P.push([i/n,v]);for(let i=0;i<n;i++)T.push([i,i+1,i+n+2],[i,i+n+2,i+n+1]);lay(P,lash,2.85,(p,s)=>{const x=lerp(x0,x1,p[0]),[,,U]=lids(s,m,x);return place(m,[x,U+(p[1]-.6)*2.8*Math.min(1,.3+4*Math.min(p[0],1-p[0]))])},T,9e9)}
   if(fem){const w=skinof(m,1);for(const d of[`M${45+r*.86} ${200-r*.62}L${45+r+9} ${200-r*.95}L${45+r*1.0} ${200-r*.18}Z`])paths(d,lash,2.6,w)}}
  /* the twelve shapes: white, a strip of shade, iris, lid and lashes, folds. Children get a soft lid without lashes */
  else if(NU){const kid=f.kid,s0=f.lashColor||(kid?'#4a2c29':LID),soft=tone(skin,.80,[1,.93,.90]),deep=tone(skin,.52,[1,.72,.67]),n=20,strip=(c,z,at,a=0,b=1)=>{const P=[],T=[];for(const v of[0,1])for(let i=0;i<=n;i++)P.push([lerp(a,b,i/n),v]);for(let i=0;i<n;i++)T.push([i,i+1,i+n+2],[i,i+n+2,i+n+1]);layAll(P,c,z,at,T,9e9)};
   if(NU.shut){/* a smile of the eye: it stays shut, and a blink only flattens it a little */const o_=s=>m>0?s.o0:s.o1,q=(x,y,s)=>place(m,[x,206+(y-206)*lerp(.72,1,o_(s))-s.wide*2]);if(kid)strip(s0,2.7,(p,s)=>{const x=lerp(x0,x1,p[0]);return q(x,tab(Ut,x)+p[1]*3*Math.min(1,.25+5*Math.min(p[0],.93-p[0])),s)},0,.93);else paths(NU.l,s0,2.7,(p,s)=>q(...p,s))}
   else{lay(O,f.sclera?t(1.2):'#efe5dd',1.1,warp);strip(f.sclera?t(f.lit?1.02:.8):'#c6afa8',1.3,(p,s)=>{const x=lerp(x0,x1,p[0]),[u,d,U,D]=lids(s,m,x);return place(m,[x,Math.min(D,U+p[1]*Math.min(4.4,(d-u)*.32))])});
    heap();
    if(kid)strip(s0,2.7,(p,s)=>{const x=lerp(x0,x1,p[0]),[,,U]=lids(s,m,x);return place(m,[x,U+.7-(1-p[1])*3.4*Math.min(1,.2+4*Math.min(p[0],1-p[0]))])});
    else paths(NU.l,s0,2.7,(p,s)=>{const[u,d,U,D]=lids(s,m,clamp(p[0],x0,x1)),y=p[1],o=m>0?s.o0:s.o1,k=clamp((y-u)/Math.max(.5,d-u));return place(m,[p[0],y+lerp(U-u,D-d,p[0]>=x1?.25*(1-o):k)])});
    strip(s0,2.85,(p,s)=>{const x=lerp(x0,x1,p[0]),[,,U,D]=lids(s,m,x),o=m>0?s.o0:s.o1;return place(m,[x,(U+D)/2+(p[1]-.6)*3.4*clamp(1-o*6)*Math.min(1,.35+5*Math.min(p[0],1-p[0]))])})}
   if(NU.s)paths(NU.s,soft,1.05,skinof(m,.4));if(NU.f)paths(NU.f,deep,1.2,skinof(m,.4));if(NU.us)paths(NU.us,soft,1.05,warp);if(NU.u)paths(NU.u,deep,1.2,warp)}
  /* the eye of the sheet: cream white with one strip of shade, iris in flat bands, one small light, a heavy lid */
  else if(G?.lam){const s0=f.lashColor||G.lid||LID,[X,Y,A,B]=G.i,E=ell(X,Y,A,B,30),w=clamp((parseInt(c.slice(1,3),16)-parseInt(c.slice(5,7),16))/200),wt=q=>q.map(v=>lerp(1,v,w));lay(O,f.sclera?t(1.2):G.mid?'#f3e8e0':G.ring?'#ebdad0':SCLERA,1.1,warp);
   {const P=[],T=[],n=18;for(const v of[0,1])for(let i=0;i<=n;i++)P.push([i/n,v]);for(let i=0;i<n;i++)T.push([i,i+1,i+n+2],[i,i+n+2,i+n+1]);lay(P,f.sclera?t(f.lit?1.02:.8):G.mid?'#c9aba4':G.ring?'#c7afa4':SCLERA_SHADE,1.3,(p,s)=>{const x=lerp(x0,x1,p[0]),[,,U,D]=lids(s,m,x);return place(m,[x,Math.min(D,U+p[1]*(G.sh||3.1))])},T,9e9)}
   if(G.star){/* the child: dark above and bright below, a soft pupil and a star */const I_=ell(X,Y,A-1.1,B-1.1,48),arc=([cx,cy,a,b])=>I_.flatMap(([x,y])=>{const q=cy-b*Math.sqrt(Math.max(0,1-((x-cx)/a)**2)),d=Y+(B-1.1)*Math.sqrt(Math.max(0,1-((x-X)/(A-1.1))**2));return q>d?[]:[[x,Math.max(y,q)]]}),[hx_,hy_,ha,hb]=G.h;lay(E,t(f.glow?.5:.36,[1,.72,.9]),1.6,iris);lay(I_,t(f.glow?.7:.54,[.98,.88,1.1]),1.7,iris);lay(I_.map(([x,y])=>[x,Math.max(y,Y-B*.80)]),t(f.glow?.8:.69,[.98,.92,1.1]),1.8,iris);lay(arc(G.mid),t(.985),1.9,iris);
    if(f.slit)lay(ell(X,Y+2,1.7,12,14),t(.3),2,iris);else lay(ell(...G.ring,18),t(f.glow?.7:.87,[1,.98,1]),2,iris);lay(ell(...G.glow,22),t(1.18,[1.02,1.3,2]),2.1,iris);lay(ell(m<0?2*X-G.dot[0]:G.dot[0],...G.dot.slice(1),12),'#f8e8da',2.3,light);
    /* four points with hollow sides */const st=Array.from({length:32},(_,i)=>{const a=i*Math.PI/16,q=1/(Math.abs(Math.cos(a))**.62+Math.abs(Math.sin(a))**.62)**(1/.62);return[hx_+ha*Math.cos(a)*q,hy_+hb*Math.sin(a)*q]});lay([...st,[hx_,hy_]],'#f6ece6',2.45,light,st.map((_,i)=>[i,(i+1)%32,32]),9e9)}
   else if(G.mid){/* four bands, dark above and bright below, and a tall light */const arc=([cx,cy,a,b])=>ell(X,Y,A-1.1,B-1.1,48).flatMap(([x,y])=>{const q=cy-b*Math.sqrt(Math.max(0,1-((x-cx)/a)**2)),d=Y+(B-1.1)*Math.sqrt(Math.max(0,1-((x-X)/(A-1.1))**2));return q>d?[]:[[x,Math.max(y,q)]]});lay(E,t(f.glow?.5:.40,[.72,.62,1.05]),1.6,iris);lay(ell(X,Y,A-1.1,B-1.1,30),t(f.glow?.7:.52,[.86,.5,1.06]),1.75,iris);lay(arc(G.mid),t(.84,[.8,.72,1.02]),1.85,iris);lay(arc(G.cut),c,1.95,iris);lay(ell(...G.glow,20),t(.999,[1.63,1.52,1]),2.05,iris);if(f.slit)lay(ell(X,Y+2,1.7,10,14),t(.3),2.2,iris);else lay(ell(...G.ring,18),t(f.glow?.7:.5,[.82,.6,1.12]),2.2,iris);lay(ell(m<0?2*G.ring[0]-G.dot[0]:G.dot[0],...G.dot.slice(1),10),t(.95,[1.35,.8,.86]),2.3,light);lay(ell(...G.h,16),'#f4f3f7',2.45,light)}else{
   lay(E,t(f.glow?.56:.42,wt([1,.86,.9])),1.6,iris);lay(ell(X,Y,A-.8,B-.8,30),t(f.glow?.8:.533,wt([1,.79,1.87])),1.75,iris);lay(ell(X,Y,A-.8,B-.8,30).map(([x,y])=>[x,Math.max(y,Y+3.2)]),t(f.glow?.9:.71,wt([1,.82,1.4])),1.85,iris);
   {const[cx,cy,a,b]=G.cut;lay(ell(X,Y,A-1,B-1,30).map(([x,y])=>[x,Math.max(y,cy-b*Math.sqrt(Math.max(0,1-((x-cx)/a)**2)))]),t(.963,wt([1,.87,.7])),1.95,iris)}
   lay(ell(...G.glow,20),t(1.16,[1.02,1.02,1]),2.05,iris);if(f.slit)lay(ell(X,Y+3,1.7,9,14),t(.3),2.2,iris);if(!f.slit&&G.pupil<=.5)lay(G.ring?ell(...G.ring,18):ell(...G.h.slice(0,2),G.h[2]+.8,G.h[3]+.8,16),t(.5,wt([1,.88,.9])),2.2,light);lay(ell(...G.h,16),G.pupil>.5?t(.36,wt([1,.9,.9])):G.ring?'#e6e8e4':LIGHT,2.4,G.pupil>.5?iris:light)}
   paths(G.l,s0,2.7,(p,s)=>{const[u,d,U,D]=lids(s,m,clamp(p[0],x0,x1)),y=p[1],o=m>0?s.o0:s.o1;/* the lid keeps its weight however closed it is; its tail joins the lower one */const k=clamp((y-u)/Math.max(.5,d-u));return place(m,[p[0],y+lerp(U-u,D-d,p[0]>=x1?.25*(1-o):k)])});
   {const P=[],T=[],n=18;for(const v of[0,1])for(let i=0;i<=n;i++)P.push([i/n,v]);for(let i=0;i<n;i++)T.push([i,i+1,i+n+2],[i,i+n+2,i+n+1]);lay(P,s0,2.85,(p,s)=>{const x=lerp(x0,x1,p[0]),[,,U,D]=lids(s,m,x),o=m>0?s.o0:s.o1;return place(m,[x,(U+D)/2+(p[1]-.6)*3.4*clamp(1-o*6)*Math.min(1,.35+5*Math.min(p[0],1-p[0]))])},T,9e9)}
   paths(G.fold,G.star?tone(skin,.92,[1,.93,.90]):tone(skin,.55,[1,.74,.68]),1.1,skinof(m,.4))}
  else if(G){paths(fem?G.l:G.c,lash,1,warp);lay(O,f.sclera?tone(c,f.lit?1:.62):flat_?SCLERA_SHADE:'#c9c6d8',1.25,warp);
   lay(O.map(p=>[p[0]-3.2,p[1]+7.5]),f.sclera?tone(c,1.16):flat_?SCLERA:'#fbfafc',1.5,(p,s)=>{const x=clamp(p[0],x0,x1),[u,d,U,D]=lids(s,m,x),k=(D-U)/Math.max(1,d-u);return place(m,[x,clamp(d>u?U+(p[1]-u)*k:U,U,D)])});
   const[X,Y,A,B]=G.i;lay(ell(X,Y,A,B,26),t(f.glow?.56:.40),1.75,iris);lay(ell(X,Y,A-1.7,B-1.7,26),c,1.95,iris);lay(ell(X,Y,A-1.7,B-1.7,26).map(([x,y])=>[x,Math.min(y,G.deep?Y+3.4-5.4*(1-((x-X)/A)**2):G.pale?Y-.5+2*(1-((x-X)/14)**2):Y-4.5-6.5*(1-((x-X)/20)**2))]),t(f.glow?.86:G.deep?.55:G.pale?.76:.66,G.deep&&[.72,1,1.02]),2.1,iris);if(G.deep)lay([[X-A*.24,Y+B*.36],[X+A*.24,Y+B*.36],[X+A*.52,Y+B*.72],[X+A*.3,Y+B*.84],[X-A*.3,Y+B*.84],[X-A*.52,Y+B*.72]],t(1.42,[1.3,1.06,.72]),2.25,iris);else lay(ell(X,Y+B*.66,A*.44,B*.24,14),t(1.5),2.25,iris);
   lay(ell(...(f.slit?[G.p[0],G.p[1],G.p[2]*.42,G.p[3]*1.35]:G.p),16),f.glow?t(f.glow>1?1.62:.60):G.pale?'#fff3d6':t(.28),2.4,iris);if(G.ring&&!f.slit&&!f.glow)lay(ell(G.p[0],G.p[1],G.p[2]-1.6,G.p[3]-1.6,14),t(.5),2.55,iris);for(const h of flat_&&f.lam!='joven'?G.h.slice(0,1):G.h)if(h)lay(ell(m<0?2*X-h[0]:h[0],h[1],h[2],h[3],12),flat_?LIGHT:'#ffffff',2.75,light);
   // a shut eye is one firm line: it thickens as the lids meet
   {const P=[],T=[],n=18;for(const v of[0,1])for(let i=0;i<=n;i++)P.push([i/n,v]);for(let i=0;i<n;i++)T.push([i,i+1,i+n+2],[i,i+n+2,i+n+1]);lay(P,lash,2.85,(p,s)=>{const x=lerp(x0,x1,p[0]),[,,U,D]=lids(s,m,x),o=m>0?s.o0:s.o1;return place(m,[x,(U+D)/2+(p[1]-.6)*3.4*clamp(1-o*2.2)*Math.min(1,.35+5*Math.min(p[0],1-p[0]))])},T,9e9)}
   pens(G.f,tone(skin,.62,[1,.8,.78]),1.5,1.1,skinof(m,.4))}
  else{lay(O,f.sand||(f.slit||f.sclera?tone(c,1.22,[1.02,1,.8]):'#fdfafa'),1,warp);{const P=flat(`M10 170H80V${o_+6}C62 ${t_(193)} 40 ${t_(192)} 16 ${t_(206)}Z`)[0],E=[];for(let i=0;i<=NT;i+=2){const x=lerp(x0,x1,i/NT);E.push([x,tab(Ut,x)])}for(let i=NT;i>=0;i-=2){const x=lerp(x0,x1,i/NT);let y=0;P.forEach((a,j)=>{const b=P[(j+1)%P.length];if((a[0]-x)*(b[0]-x)<=0&&a[0]!=b[0])y=Math.max(y,lerp(a[1],b[1],(x-a[0])/(b[0]-a[0])))});E.push([x,clamp(y,tab(Ut,x),tab(Dt,x))])}lay(E,'#cdc6d2',1.25,warp)}
   const rx=12.6,ry=15.2;lay(ell(45,cy,rx+1.5,ry+1.5,26),tone(c,f.glow?.54:.36),1.6,iris);lay(ell(45,cy,rx,ry,26),c,1.8,iris);lay(ell(45,cy,rx,ry,26).map(([x,y])=>[x,Math.min(y,cy-1+3*(1-((x-45)/20)**2))]),tone(c,f.glow?.86:.62),1.95,iris);lay(ell(45,cy+10,7.6,4.4,14),tone(c,1.42),2.1,iris);lay(ell(45,cy-1,f.slit?2:4.4,f.slit?10:6,14),tone(c,f.glow?f.glow>1?1.6:.60:.24),2.25,iris);lay(ell(m*-5.5+45,cy-5,3.3,2.7,12),'#ffffff',2.4,light);lay(ell(m*5.5+45,cy+6,1.7,1.5,10),'#ffffff',2.4,light);
   const T=t_,o=o_,k=fem?1:.72;paths(`M17 ${T(206.5)}C25 ${T(191)-3*k} 38 ${T(184)-4*k} 52 ${T(184.5)-4*k}C61 ${T(185)-3.6*k} 69 ${o-5*k} ${fem?77:74} ${o-(fem?7:3)}C76 ${o-.5} 73 ${o+1.5} 70.5 ${o+4}C64 ${T(190.5)} 58 ${T(189)} 51 ${T(188.5)}C39 ${T(188)} 28 ${T(193)} 17 ${T(206.5)}Z`,lash,2.7,(p,s)=>{/* the lid keeps its thickness however closed it is */const[u,,U]=lids(s,m,p[0]);return place(m,[p[0],p[1]+U-u])});
   if(fem){const r=skinof(m,1);for(const d of[`M62 ${T(186)}L72 ${o-16}L70 ${o-3}Z`,`M49 ${T(185)-2}L55 ${T(185)-11}L56 ${T(185)-2}Z`,`M71 ${o+1}L77 ${o}L70 ${o+6}Z`])paths(d,lash,2.6,r);const w=(p,s)=>{const[,d,,D]=lids(s,m,p[0]);return place(m,[p[0],p[1]+D-d])};for(const d of[`M66 ${T(205)}L71 ${T(208)}L64 ${T(208)}Z`,'M59 210L65 216L56 212Z'])paths(d,lash,2.6,w)}
   pens(`M66 ${T(205)}C61 211 53 213.4 44 213.6`,lash,fem?1.7:1.3,2.6,(p,s)=>{const[,d,,D]=lids(s,m,p[0]);return place(m,[p[0],p[1]+D-d])});pens(`M27 ${T(185)-6}C36 ${T(180)-6.5} 52 ${T(178)-6} 66 ${o-13}`,tone(skin,.66,[1,.8,.78]),1.5,1.1,skinof(m,.4))}
  // ---- brows
  onMask=false;
  const top=G?G.top:{afilado:183,sereno:182,redondo:176,cansado:189}[f.eyes]??183,bs=(f.browSize??1)*(f.stout&&ST?f.stout.brow:1),by=ey+(top-200)*zy-top-(f.browY??0)*8+(f.stout&&ST?f.stout.low:0),kx=ST&&f.stout?Math.min(bs*(1+(zx-1)*.6),(f.stout.half*.93-ex)/33,(ex-7)/29):bs*(1+(zx-1)*.6),/* hers is shortened on the outside, like the eye */kout=ST?.fit?Math.min(kx,(f.edge.half*.95-ex)/33):kx;
  const brow=(dy,cy0)=>(p,s)=>{const x=(p[0]-45)*(p[0]>45?kout:kx),y=(p[1]-cy0)*bs,a=s.ba,ca=Math.cos(a),sa=Math.sin(a);return[m*(ex+x*ca+y*sa-s.bi),dy+cy0+y*ca-x*sa+(m>0?s.by0:s.by1)]};
  if(BROWS[f.brows]){const own=LAB?LAB.top:EYES[f.brows].top,q=clamp(top-own,-10,8),c0=own-17,r=brow(clamp(q+by,-26,20),c0),alt=m<0&&BROWS[f.brows+'_i'];const nb=EYES[f.brows].nu,bn=nb?browTint(f):bc;paths(LAB?LAB.brow:alt||BROWS[f.brows],nb?.brow2?tone(bn,.62):bn,3,r);if(nb?.brow2)paths(nb.brow2,tone(bn,1.12),3.12,r);if(FROWN[f.brows]&&!alt)pens(FROWN[f.brows],tone(skin,.62,[1,.8,.78]),1.4,1.1,r)}
  else{const b={neutral:[172,167,171],firme:[177,168,167],suave:[168,167,175],alta:[165,159,165]}[f.brows]||[172,167,171],w=lerp(2.7,4,sq),y=lerp(0,4,sq);paths(`M18 ${b[0]+y+w*.6}C27 ${b[1]+y-w} 48 ${b[1]+y-w-1} 75 ${b[2]+y}C52 ${b[1]+y+1} 34 ${b[1]+y+w*.7} 19 ${b[0]+y+w*1.5}Z`,bc,3,brow(clamp((G?clamp(G.top-180,-9,3):0)+by,-26,20),168))}
  // ---- colour on the cheeks and a tear: both grow from nothing
  const grow=(k,x,y)=>(p,s)=>[m*(x+(p[0]-x)*s[k]),y+(p[1]-y)*s[k]],cheek=ey+27*zy;lay(ell(ex+7,cheek,15,6.5,18),tone(skin,.99,[1,.88,.86]),.8,grow('blush',ex+7,cheek));for(const d of[-6,0,6])lay(pen([[ex+9+d,cheek-4],[ex+5+d,cheek+4]],1.7),tone(skin,.8,[1,.62,.6]),1,grow('blush',ex+7+d,cheek));
  const tx=ex+12*zx,ty=ey+17*zy,drop=k=>[[0,-7],[1.8,-3],[3.7,1],[3.9,4],[2.6,6.6],[0,7.6],[-2.6,6.6],[-3.9,4],[-3.7,1],[-1.8,-3]].map(q=>[tx+q[0]*k,ty+5+q[1]*k]);if(m>0){lay(drop(1.25),'#5b9fd0',2.9,grow('tear',tx,ty-2));lay(drop(.95),'#c4ecff',3.05,grow('tear',tx,ty-2));lay(ell(tx-1.2,ty+7.5,1,1.6,8),'#ffffff',3.2,grow('tear',tx,ty-2))}}
 // ---- mouth: everything hangs from two curves
 // 'ninguna' has no mouth at rest, but a gesture still brings one
 {const show=s=>f.hush||f.mw===0?0:clamp(s.m.w/5),my=lerp(253,257,sq)+((f.chinY??291)-291)*.18+(f.mouthY||0),ink=f.lips=='pintados'?tone(f.lipColor||tone(skin,.90,[1,.767,.758]),.55,[1,.62,.66]):f.lam=='infante'?tone(skin,.66,[1,.74,.66]):girl?tone(skin,.67,[1,.54,.60]):f.own&&!f.plainLips?tone(skin,.24,[1,.72,.72]):tone(skin,.45,[1,.66,.66]),N=14;
  const lip=(s,t,low)=>{const mw=f.hush?0:f.mw??1,/* a very wide mouth opens and smiles without leaving the face */top=f.mwMax,mh=top?1.5:1+(mw-1)*.55,w=top?Math.min(s.m.w*mw,top):s.m.w*mw,c=s.m.c*mh,u=s.m.u*mh,l=s.m.l*mh,k=s.m.sk*mh,wv=s.m.wv,/* the line of the sheet is flat */rest=clamp(1-Math.abs(l-u)),fl=f.lam&&!girl&&!f.plainLips?.6*rest:0,x=[-w,-w*(low?.75:.45),w*(low?.75:.45),w],y=(low?l:u)-fl,up=/* a closed mouth of hers turns up at the corners, as drawn */girl?3.1*rest*clamp(1-Math.abs(c-(l+u)/2)/2.6):0,p=bez([[x[0],c-up],[x[1],y+up*.33],[x[2],y+up*.33],[x[3],c-up]],t);return[p[0],p[1]+(w?k*p[0]/w:0)+wv*Math.sin(t*PI*4)*Math.sin(t*PI)]},at=(s,t,v)=>{const a=lip(s,t,0),b=lip(s,t,1);return[lerp(a[0],b[0],v),my+lerp(a[1],b[1],v)]};
  const sheet=(c,z,ta,tb,rows,rule)=>{const P=[],T=[];for(let r=0;r<=rows;r++)for(let i=0;i<=N;i++)P.push([lerp(ta,tb,i/N),r/rows]);for(let r=0;r<rows;r++)for(let i=0;i<N;i++){const a=r*(N+1)+i;T.push([a,a+1,a+N+2],[a,a+N+2,a+N+1])}onLip=true;lay(P,c,z,rule,T,9e9);onLip=false};
  sheet('#7d2f35',1,0,1,3,(p,s)=>at(s,p[0],p[1]));
  sheet('#e08a85',1.25,.14,.86,1,(p,s)=>{const e=Math.sin((p[0]-.14)/.72*PI);return at(s,p[0],p[1]?.98:.98-.42*Math.sqrt(Math.max(0,e))*s.m.tg)});
  sheet('#fdfafa',1.4,.07,.93,1,(p,s)=>at(s,p[0],p[1]*Math.min(.62,.26*s.m.th)));
  /* fangs hang from the lips themselves, so they ride every gesture; over a shut mouth only their tips show */
  if(f.fangs)for(const[t0,low,len,hw]of[[.17,0,12,.085],[.83,0,12,.085],[.27,1,8,.065],[.73,1,8,.065]]){onLip=true;for(const[c,z,g]of[[tone(skin,.3),1.44,1.5],['#fbf8ee',1.5,0]])lay([[-1,0],[1,0],[0,1]],c,z,(p,s)=>{const o=clamp((s.m.l-s.m.u)/12),a=lip(s,clamp(t0+p[0]*(hw+g*.014)),low),L=p[1]*(len*lerp(.42,1,o)+g);return[a[0],my+a[1]+(low?-1:1)*(L-(p[1]?0:.4))]},[[0,1,2]],9e9);onLip=false}
  const stroke=(low,w,z)=>sheet(ink,z,0,1,1,(p,s)=>{const a=lip(s,p[0],low),b=lip(s,Math.min(1,p[0]+.02),low),c=lip(s,Math.max(0,p[0]-.02),low),l=Math.hypot(b[0]-c[0],b[1]-c[1])||1,k=(p[1]-.5)*w*show(s)*(.55+.45*Math.min(1,Math.min(p[0],1-p[0])*8));return[a[0]-(b[1]-c[1])/l*k,my+a[1]+(b[0]-c[0])/l*k]});
  // painted lips: two flat shapes that hang from the same curves, so they open, smile and close with the mouth
  if(f.lips=='pintados'){const lc=f.lipColor||tone(skin,.90,[1,.767,.758]),e=t=>Math.sin(clamp(t)*PI),up=t=>3.5*Math.min(1,e(t)*1.25)**.9-.9*Math.exp(-(((t-.5)/.09)**2)),dn=t=>7.6*e(t)**1.15,k=s=>show(s)*(f.eyeSize?1:1);
   sheet(tone(lc,.905,[1,.90,.90]),.35,0,1,2,(p,s)=>{const a=lip(s,p[0],0);return[a[0],my+a[1]-up(p[0])*(1-p[1])*k(s)]});
   sheet(lc,.35,0,1,2,(p,s)=>{const a=lip(s,p[0],1),g=Math.max(0,s.m.l-s.m.u);return[a[0],my+a[1]+dn(p[0])*p[1]*k(s)*lerp(1,.62,clamp(g/14))]});
   sheet(tone(skin,.955,[1,.955,.935]),.3,0,1,1,(p,s)=>{const k_=k(s),g=Math.max(0,s.m.l-s.m.u);return[(p[0]-.5)*13*k_,my+lip(s,.5,1)[1]+dn(.5)*k_*lerp(1,.62,clamp(g/14))+1.6+p[1]*2.6*e(p[0])*k_]})}
  {const q=f.lam&&!f.plainLips?f.lips=='pintados'?.58:.72:1+((f.mw??1)-1)*.45;const h=f.lips=='pintados'?1.4:0;stroke(0,1.9*q,1.7+h);stroke(1,1.2*q,1.6+h)}
  if(!f.own||f.plainLips)paths('M-6 4.5C-3 7.5 3 7.5 6 4.5Z',sk,.8,(p,s)=>{const g=Math.max(0,s.m.l-s.m.u),k=clamp(1-g/9)*show(s);return[p[0]*k,my+lip(s,.5,1)[1]+p[1]-.6]})}
 for(const[P,c,q]of over)lay(P,c,3.5+q,p=>[p[0]/fw,p[1]]);
 const n=V.length;
 return{n,I,C,...(f.lit&&{eyeAt:ey-3*zy}),at(s,out=new Float32Array(n*3),lift=0,o=[0,0,0]){for(let i=0;i<n;i++){const[p,r,z,Z]=V[i],q=r(p,s);if(f.plane){const w=f.plane(q[0],q[1],3+z*.6,ex,ey);out[i*3]=w[0]/H-o[0];out[i*3+1]=(1397-w[1])/H+lift-o[1];out[i*3+2]=w[2]/H-o[2];continue}const x=q[0]*K*fw,y=291*(1-K)+K*q[1];out[i*3]=x/H-o[0];out[i*3+1]=(1397-y)/H+lift-o[1];out[i*3+2]=(Z(x,y)+.5+z*.45)/H-o[2]}return out}}}
// cut a polygon to a box, for what covers only part of the face
export function inBox(P,[a,b,c,d]){for(const[i,v,s]of[[0,a,1],[1,b,1],[0,c,-1],[1,d,-1]]){const o=[];P.forEach((p,j)=>{const q=P[(j+1)%P.length],A=(p[i]-v)*s>=0,B=(q[i]-v)*s>=0;if(A)o.push(p);if(A!=B){const t=(v-p[i])/(q[i]-p[i]);o.push([lerp(p[0],q[0],t),lerp(p[1],q[1],t)])}});P=o}return P}
// controls that travel in the GLB: name -> state
export function targets(f){const n=stateOf(f,'neutral'),L=x=>withLife(n,x);return{'Parpadear':L({b0:1,b1:1}),'Cerrar ojo izquierdo':L({b0:1}),'Cerrar ojo derecho':L({b1:1}),'Mirar izquierda':L({lx:1}),'Mirar derecha':L({lx:-1}),'Mirar arriba':L({ly:1}),'Mirar abajo':L({ly:-1}),...Object.fromEntries(Object.keys(EXPRESSIONS).filter(k=>k!='neutral').map(k=>[EXPRESSIONS[k].n,stateOf(f,k)]))}}
