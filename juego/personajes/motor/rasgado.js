// rasgado.js — clothes that have been through too much. Works on any garment once it is made: real holes, hems in rags, legs and sleeves torn off short,
// and on top faded cloth, dirt and rust. Under a hole there is skin, or whatever the skeleton keeps there.
import {H,FLOOR} from './kit.js';
import {lerp,norm,sub,mul,add,rng} from './mesh.js';
import {poly} from './paint.js';
const CLOTH=/^(Torso|Pantalón|Falda|Vestido|Abrigo|Faldón|Chaleco|Capa|Poncho|Capelina|Tabardo|Sobrefalda|Volante|Chaqueta|Saco|Mangas?|Peto de tela)/;
const isCloth=p=>p.mat=='tela'&&CLOTH.test(p.name),low=p=>/^(Pantalón|Falda|Faldón|Sobrefalda|Volante)/.test(p.name);
const px=(p,i)=>[p.P[i][0]*H,FLOOR-p.P[i][1]*H,p.P[i][2]*H],wl=(W,q,t)=>{const o={};const a=W[q[0]],b=W[q[1]];for(const k in a)o[k]=(o[k]||0)+a[k]*(1-t);for(const k in b)o[k]=(o[k]||0)+b[k]*t;return o};
const put=(p,v,w)=>{p.P.push(v);p.W.push(w);if(p.px)p.px.push([v[0]*H,FLOOR-v[1]*H,v[2]*H]);if(p.inkW)p.inkW[p.P.length-1]=.75;return p.P.length-1},arm=w=>Object.entries(w).some(([k,v])=>/UpperArm|Forearm|Hand/.test(k)&&v>.5);
export const RAGS=['normal','gastada','desgarrada'];
// what each level does to the cut of a limb: how much stays, left and right never the same
export const CUT={leg:{L:1085,R:1190},arm:{L:.42,R:.72}};
function edges(p){const E=new Map();p.F.forEach((F,n)=>F.f.forEach((a,i)=>{const b=F.f[(i+1)%F.f.length];if(a==b)return;const k=a<b?a*1e5+b:b*1e5+a;(E.get(k)||E.set(k,[]).get(k)).push([n,a,b,i])}));return E}
/* a hem in rags: the turned edge goes, and teeth of cloth hang where it was */
function fray(p,r,lv){const hem=F=>F.tag?.rim||F.tag?.hem;const mid=F=>F.f.reduce((a,i)=>add(a,mul(px(p,i),.25)),[0,0,0]),B=[];
 const neck=q=>q[1]<430&&Math.abs(q[0])<105;const rims=new Set(p.F.filter(F=>hem(F)&&!neck(mid(F))));if(rims.size)p.F=p.F.filter(F=>!rims.has(F));
 const add_=[];for(const e of edges(p).values()){if(e.length!=1)continue;const[n,a,b,i]=e[0],F=p.F[n];if(F.tag?.inside||F.tag?.rim||new Set(F.f).size<4)continue;const A=px(p,a),C=px(p,b),m=mul(add(A,C),.5);if(neck(m))continue;const c=F.f[(i+2)%4],d=F.f[(i+3)%4],o=sub(m,mul(add(px(p,c),px(p,d)),.5)),L=Math.hypot(...sub(C,A));const isArm=arm(p.W[a]);if(L<3||!isArm&&o[1]<Math.abs(o[0])*.8)continue;const u=norm(o);
  const N=L>34?2:1,ua=F.uv[i],ub=F.uv[(i+1)%4],uc=F.uv[(i+2)%4],ud=F.uv[(i+3)%4],ol=Math.hypot(...o)||1;for(let k=0;k<N;k++){if(r()<.16)continue;const t0=k/N,t1=(k+1)/N,tt=lerp(t0,t1,.2+r()*.6),h=(isArm?6+r()*15:9+r()*24)*(lv>1?1.2:.7)*(r()<.14?1.7:1),pt=t=>mul([0,1,2].map(j=>lerp(p.P[a][j],p.P[b][j],t)),1),uv=t=>[lerp(ua[0],ub[0],t),lerp(ua[1],ub[1],t)],du=[((ua[0]+ub[0])-(uc[0]+ud[0]))/2/ol*h,((ua[1]+ub[1])-(uc[1]+ud[1]))/2/ol*h];
   const i0=k?put(p,pt(t0),wl(p.W,[a,b],t0)):a,i1=k<N-1?put(p,pt(t1),wl(p.W,[a,b],t1)):b,T=pt(tt);T[0]+=u[0]*h/H;T[1]-=u[1]*h/H;T[2]+=u[2]*h/H;const t=put(p,T,wl(p.W,[a,b],tt)),s=uv(tt);/* the tooth wears the colour next to it, not what lies past the edge of the paint */s[0]-=du[0]*.25;s[1]-=du[1]*.25;add_.push({f:[i1,i0,t,t],uv:[uv(t1),uv(t0),s,s],chart:F.chart,tag:{...F.tag,rag:1}})}}
 p.F.push(...add_)}
/* a hole: four faces around a point give way to a ragged star. The patch of skin behind goes to `under` */
function hole(p,v,r,size,under,N){const fs=p.F.filter(F=>F.f.includes(v));if(fs.length!=4||fs.some(F=>F.chart!=fs[0].chart||new Set(F.f).size<4||F.tag?.rim||F.tag?.inside||F.tag?.rag||F.tag?.hole))return false;
 const nx=new Map(),uv=new Map();let cu;for(const F of fs){const i=F.f.indexOf(v);cu=F.uv[i];for(let k=1;k<3;k++)nx.set(F.f[(i+k)%4],F.f[(i+k+1)%4]);F.f.forEach((a,k)=>uv.set(a,F.uv[k]))}
 const ring=[];let a=nx.keys().next().value;for(let k=0;k<8&&a!=null;k++){ring.push(a);a=nx.get(a)}if(ring.length!=8||new Set(ring).size!=8||a!=ring[0])return false;
 const C=p.P[v],ax=under?ring.map((q,k)=>[Math.hypot(...sub(p.P[q],C))*(.7+r()*.6),k]).sort((a,b)=>b[0]-a[0])[0][1]:0,sk=under?r():0,/* in flesh a tear runs long one way and narrow the other, and never the same twice */K=under?ring.map((_,k)=>{const d=Math.min((k-ax+8)%8,(ax-k+8)%8);return d==0?.97:d==4?.82+r()*.15:d==2?.10+r()*.16:((k-ax+8)%8<4)==(sk<.5)?.34+r()*.3:.16+r()*.2}):ring.map((_,k)=>size*(k%2?.62+r()*.3:.36+r()*.26)),inn=ring.map((q,k)=>put(p,[0,1,2].map(j=>lerp(C[j],p.P[q][j],K[k])),wl(p.W,[v,q],K[k]))),iu=ring.map((q,k)=>[0,1].map(j=>lerp(cu[j],uv.get(q)[j],K[k])));
 const S=new Set(fs);p.F=p.F.filter(F=>!S.has(F));for(let k=0;k<8;k++){const j=(k+1)%8;p.F.push({f:[ring[k],ring[j],inn[j],inn[k]],uv:[uv.get(ring[k]),uv.get(ring[j]),iu[j],iu[k]],chart:fs[0].chart,tag:{...fs[0].tag,hole:1}})}
 if(under){const n=N[v],d=2.6/H,I=ring.map((q,k)=>{const t=Math.min(1,K[k]+.12);return put(under,[0,1,2].map(j=>lerp(C[j],p.P[q][j],t)-n[j]*d),wl(p.W,[v,q],t))}),k_=fs[0].chart.slice(-2)=='_b'?'_b':'_f',q=i=>[under.P[i][0]*H,FLOOR-under.P[i][1]*H];for(const f of[[0,1,2,3],[0,3,4,7],[4,5,6,7]])under.F.push({f:f.map(i=>I[i]),uv:f.map(i=>q(I[i])),chart:'piel_rota'+k_})}
 return true}
/* legs and sleeves end where they were torn off */
function shorten(p,cut){p.F=p.F.filter(F=>{const m=F.f.reduce((a,i)=>add(a,mul(px(p,i),.25)),[0,0,0]),w=p.W[F.f[0]],S=m[0]>0?'L':'R';if(/^Pantalón/.test(p.name)&&cut.leg)return m[1]<cut.leg[S];if(!low(p)&&arm(w)&&cut.arm)return cut.arm(m,S);return true})}
export function rip(parts,charts,s,B,lv,o={}){if(!lv)return;const r=rng(o.seed||7),J=B.joints,cl=parts.filter(isCloth);if(!cl.length)return wear(parts,charts,lv,r);
 const outer=cl.reduce((a,p)=>Math.max(a,p.layer||0),0),bare=s.shoes.type=='descalzo',cut=lv>1?{leg:bare?CUT.leg:null,arm:(m,S)=>{const a=J['Forearm'+S],b=J['Hand'+S],t=(m[1]-a[1])/(b[1]-a[1]);return t<CUT.arm[S]}}:{};
 const skin=o.skin&&{name:'Piel rota',P:[],W:[],F:[],px:[],mat:'piel',plain:1,layer:1};
 for(const p of cl){if(lv>1)shorten(p,cut);fray(p,r,lv)}
 /* where cloth gives first: knees, thighs, belly, ribs, elbows, shoulder blades */
 const want=[...'LR'].flatMap((S,i)=>{const m=i?-1:1,k=J['Shin'+S],e=J['Forearm'+S],t=J['Thigh'+S],u=J['UpperArm'+S];return[[k[0],k[1]-10+i*26,40],[lerp(t[0],k[0],.5)+m*20,lerp(t[1],k[1],.5)-i*40,40],[e[0]+m*4,e[1]-24+i*20,20],[u[0]+m*6,u[1]+46+i*26,-20],[m*(48+i*18),470+i*70,70],[m*56,430+i*90,-70],[lerp(t[0],k[0],.3)-m*4,lerp(t[1],k[1],.3)+i*90,-60]]}).concat([[20,590,80],[-60,410,80],[30,1120,60],[-70,900,70],[70,1180,60]]);
 const at=[];const use=lv>1?want:want.filter((_,i)=>i%3==0);for(const w of use){let best=null,bd=46;for(const p of cl){if((p.layer||0)<outer&&!low(p)&&cl.some(q=>q!=p&&!low(q)&&q.layer>p.layer))continue;p.P.forEach((_,i)=>{const q=px(p,i),d=Math.hypot(q[0]-w[0],(q[1]-w[1])*.9,(q[2]-w[2])*.45);if(d<bd){bd=d;best=[p,i]}})}if(!best)continue;const[p]=best,N=p.normals(),C=px(p,best[1]);const near=p.P.map((_,i)=>[Math.hypot(...sub(px(p,i),C)),i]).filter(q=>q[0]<34).sort((a,b)=>a[0]-b[0]).slice(0,8);for(const[,i]of near)if(hole(p,i,r,lv>1?1:.72,skin,N)){at.push(px(p,i));break}}
 if(skin&&skin.F.length){const sk=parts.find(p=>p.name=='Cuerpo');const P=Object.assign(Object.create(Object.getPrototypeOf(sk)),skin);parts.push(P)}
 wear(parts,charts,lv,r);return at}
/* faded cloth, dirt that climbs from the hems, rust on metal: flat patches with hard edges, like the rest of the drawing */
function wear(parts,charts,lv,r){const C=new Map();for(const p of parts)if(isCloth(p)||p.mat=='metal')for(const F of p.F)C.set(F.chart,p.mat=='metal'?'m':'t');for(const[k,t]of C){const c=charts[k];if(!c?.paint||c.old)continue;const was=c.paint,sd=1+(r()*1e5|0);c.old=1;c.paint=(x,...a)=>{was(x,...a);const q=rng(sd);x.save();const blot=(n,cols,y0,y1,w,al)=>{for(let i=0;i<n;i++){const X=-330+q()*660,Y=y0+q()*(y1-y0),R=w*(.4+q()),m=5+(q()*3|0);x.globalAlpha=al*(.5+q()*.5);poly(x,Array.from({length:m},(_,j)=>{const z=j/m*6.283,e=R*(.55+q()*.6);return[X+Math.cos(z)*e,Y+Math.sin(z)*e*1.25]}),cols[q()*cols.length|0])}};
   if(t=='m'){blot(26*lv,['#7a4a2c','#8d5a34','#5c3a2a'],280,1300,13,.62);blot(16*lv,['#3c3a3c'],280,1300,8,.4)}else{blot(20*lv,['#e8dfc8','#cfc4aa'],300,1300,24,.16);blot(22*lv,['#3a3022','#4a3a28'],300,1300,22,.3);blot(20*lv,['#3a3022'],1040,1330,26,.4);if(lv>1)blot(5,['#4a1f1c'],380,1000,20,.45)}x.restore()}}}

/* ten thousand triangles, dressed: what is over comes first out of linings (cloth is drawn on both sides anyway), then out of turned edges, then out of buttons and ornaments nobody would miss on rags */
const LIMIT=9960,count=parts=>parts.reduce((n,p)=>n+p.F.length*2,0);
export function budget(parts){let n=count(parts);const cut=f=>{if(n>LIMIT)for(const p of parts){if(p.mat=='piel'||p.mat=='hueso'||/^(Arma|Escudo)$/.test(p.name))continue;const F=p.F.filter(F=>!f(F,p));n-=(p.F.length-F.length)*2;p.F=F;if(n<=LIMIT)break}};
 cut(F=>F.tag?.inside);cut((F,p)=>F.tag?.rim&&isCloth(p));cut(F=>F.tag?.rim);if(n>LIMIT)for(const p of[...parts].filter(p=>!isCloth(p)&&!/piel|hueso|pelo|metal/.test(p.mat||'')&&!/^(Arma|Escudo|Cabello|Zapato|Bota)/.test(p.name)&&p.F.length>24).sort((a,b)=>(b.layer||0)-(a.layer||0))){if(n<=LIMIT)break;n-=p.F.length*2;p.F=[]}}
