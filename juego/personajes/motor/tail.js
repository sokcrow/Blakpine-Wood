// tail.js — a tail has bones of its own and is posed from its tip (IK): a mood says where the tip goes and how it moves,
// a curve joins it to the hips, and weight, floor, legs and cloth have their say. Which mood shows depends on the creature,
// on what it is doing and on its face, unless the character sheet fixes one.
export const TAIL=['Tail1','Tail2','Tail3','Tail4','Tail5','Tail6','Tail7'],TAILS=[...TAIL,'TailTip'];
const {sin,cos,PI,max,min,hypot,abs,sqrt,tanh}=Math,TAU=2*PI,N=TAIL.length;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),nrm=a=>{const l=hypot(...a)||1;return mul(a,1/l)},sat=v=>min(1,max(0,v)),ss=v=>{v=sat(v);return v*v*(3-2*v)};
// Lengths are parts of the tail; x = its side, y = up, z = forward. out: how it leaves the body · to: where the tip waits · end: where the tip points
// sway: reach of the tip on each axis · hz: how often · snap: 1 = stops at each side like a lash · shake: fine tremble · twice: the tip draws an eight
export const MOODS={
 tranquila:{n:'Tranquila',out:[.05,-.6,-.8],to:[.26,-.46,-.56],end:[.5,.7,-.4],sway:[.17,.04,.03],hz:.3},
 alegre:{n:'Alegre',out:[0,.25,-1],to:[.04,.40,-.56],end:[.15,1,-.1],sway:[.40,.06,.04],hz:1.3},
 juguetona:{n:'Juguetona',out:[.1,-.35,-.9],to:[.38,.06,-.50],end:[.7,.6,.1],sway:[.26,.17,.06],hz:.5,twice:1},
 curiosa:{n:'Curiosa',out:[0,-.1,-1],to:[.16,.44,-.40],end:[.7,-.5,.35],sway:[.13,.05,.05],hz:.4},
 orgullosa:{n:'Orgullosa',out:[0,.35,-1],to:[.14,.62,-.46],end:[.35,.5,-.7],sway:[.08,.03,.02],hz:.28},
 alerta:{n:'Alerta',out:[0,-.2,-1],to:[.05,.26,-.80],end:[.1,.6,-.7],sway:[.03,.02,0],hz:.5,shake:.010},
 amenazante:{n:'Amenazante',out:[.1,-.25,-1],to:[.42,.56,-.26],end:[.1,-.25,1],sway:[.10,.06,.08],hz:.6,twice:1},
 enojada:{n:'Enojada',out:[0,-.35,-1],to:[0,-.20,-.70],end:[0,.25,-.9],sway:[.52,.05,.02],hz:.85,snap:1},
 triste:{n:'Triste',out:[.02,-1,-.45],to:[.10,-.88,-.24],end:[.15,-.35,-.9],sway:[.035,0,.02],hz:.25},
 miedo:{n:'Con miedo',out:[.15,-1,-.4],to:[.36,-.60,.10],end:[-.2,-.1,1],sway:[.02,.02,.02],hz:.4,shake:.012}};
export const MOOD_LIST=['auto',...Object.keys(MOODS)];
// how each creature carries it: size of its gestures, their pace, weight (a heavy tail cannot rise much) and what it does at rest and in a fight
const NATURE={felinae:{amp:1.0,pace:1.05,heavy:0,rest:"tranquila",fight:"enojada"},lizalin:{amp:.5,pace:.5,heavy:1,rest:'tranquila',fight:'amenazante'},kenku:{amp:.55,pace:1.3,heavy:.3,rest:'tranquila',fight:'alerta',stiff:.16,side:.2},kobold:{amp:1.05,pace:1.5,heavy:.1,rest:'curiosa',fight:'enojada'},tiefling:{amp:1,pace:1,heavy:0,rest:'juguetona',fight:'amenazante'},draconido:{amp:.62,pace:.6,heavy:1,rest:'tranquila',fight:'alerta'},gato:{amp:1.05,pace:1.15,heavy:0,rest:'curiosa',fight:'enojada'},aviano:{amp:.42,pace:.9,heavy:.35,rest:'tranquila',fight:'alerta',stiff:.16,side:.2},otro:{amp:.9,pace:.9,heavy:.1,rest:'tranquila',fight:'alerta'}};
const FACE={enojo:'enojada',triste:'triste',pena:'miedo',dolor:'miedo',sorpresa:'alerta',feliz:'alegre',risa:'alegre',burla:'juguetona',guino:'juguetona',sueno:'tranquila'};
const DOES={Saludar:'alegre',Festejar:'alegre',Bailar:'juguetona',Victoria:'orgullosa','Posar con el arma':'orgullosa','Manos en la cintura':'orgullosa',Pensativo:'curiosa','Brazos cruzados':'enojada','Señalar':'alerta','En guardia':'*',Ataque:'*','Ataque especial':'*',Combo:'*'};
export const moodOf=(t,clip)=>{const n=NATURE[t.who=='elnae'?'aviano':t.who]||NATURE.otro;if(t.mood!='auto'&&MOODS[t.mood])return t.mood;const d=DOES[clip];return d=='*'?n.fight:d||FACE[t.face]||n.rest};

// ---- bones along the modelled tail. C: its centre line in sheet px, from the hips out. Returns how much each bone holds at a point of it (0..1)
export function tailRig(B,C,o){const l=[0];for(let i=1;i<C.length;i++)l.push(l[i-1]+hypot(...sub(C[i],C[i-1])));const T=l.at(-1),at=s=>{const d=s*T;let i=1;while(i<l.length-1&&l[i]<d)i++;return mix(C[i-1].slice(0,3),C[i].slice(0,3),(d-l[i-1])/((l[i]-l[i-1])||1))};
 TAILS.forEach((b,i)=>B.joints[b]=at(i/N));B.tail=o;
 const hold=s=>{const x=min(N-1e-4,max(0,s*N)),i=Math.floor(x),f=x-i,h=.4,w={};let a=1;if(f<h){const k=.5-.5*ss(f/h);w[i?TAIL[i-1]:'Hips']=k;a-=k}else if(f>1-h&&i<N-1){const k=.5*ss((f-1+h)/h);w[TAIL[i+1]]=k;a-=k}w[TAIL[i]]=a;return w};
 return{hold,s:i=>{const a=Math.floor(i),b=min(l.length-1,a+1);return(l[a]+(l[b]-l[a])*(i-a))/T}}}

// a curve that leaves along a, arrives along b and is as long as the tail; cut in pieces of the given lengths
const nrm4=q=>{const l=hypot(...q)||1;return q.map(v=>v/l)};
function curve(P,Q,a,b,len,turn){const L=len.reduce((s,v)=>s+v,0),M=28,pts=h=>{const A=add(P,mul(a,h)),B=sub(Q,mul(b,h*.8)),o=[];for(let i=0;i<=M;i++){const t=i/M,u=1-t;o.push([0,1,2].map(c=>u*u*u*P[c]+3*u*u*t*A[c]+3*u*t*t*B[c]+t*t*t*Q[c]))}return o},size=p=>{let s=0;for(let i=1;i<p.length;i++)s+=hypot(...sub(p[i],p[i-1]));return s};
 let lo=0,hi=L*2;for(let i=0;i<14;i++){const h=(lo+hi)/2;size(pts(h))<L?lo=h:hi=h}const p=pts(lo),out=[P];let i=1,d=0,w=0;for(const l of len){w+=l;while(i<M&&d+hypot(...sub(p[i],p[i-1]))<w){d+=hypot(...sub(p[i],p[i-1]));i++}const s=hypot(...sub(p[i],p[i-1]))||1;out.push(mix(p[i-1],p[i],(w-d)/s))}
 // then every joint takes its share of the bend, like a rod, while the chain turns joint by joint until the tip is on its mark
 const n=len.length,D=len.map((l,j)=>nrm(sub(out[j+1],out[j]))),lay=()=>{out[0]=P;for(let j=0;j<n;j++)out[j+1]=add(out[j],mul(D[j],len[j]))};
 for(let k=0;k<30;k++){if(k<24){const o=D.map(d=>[...d]);for(let j=1;j<n-1;j++)D[j]=nrm(mix(o[j],mix(o[j-1],o[j+1],.5),.5))}lay();
  for(let j=n-1;j>=0;j--){const g=j?.45:.12,u=nrm(sub(out[n],out[j])),v=nrm(sub(Q,out[j])),x=turn.arc(u,v),q=nrm4([x[0]*g,x[1]*g,x[2]*g,1-g+x[3]*g]);for(let i=j;i<n;i++)D[i]=nrm(turn.rot(q,D[i]));for(let i=j;i<n;i++)out[i+1]=add(out[i],mul(D[i],len[i]))}}
 return out}

// no joint folds more than this, and the first one always leaves backwards
const BEND=.80,ROOT=1.25,within=(d,a,lim)=>{const c=max(-1,min(1,d[0]*a[0]+d[1]*a[1]+d[2]*a[2]));if(c>=cos(lim))return d;let n=sub(d,mul(a,c));if(hypot(...n)<1e-5)n=[a[1],a[2],a[0]];n=nrm(n);return add(mul(a,cos(lim)),mul(n,sin(lim)))};
// the closer to the floor, the flatter it comes down
const land=v=>v<0?v*.6:v;
// poses the tail in every frame of a clip. q: quaternion tools of the rig · cloth: names of the skirt columns in use
export function poseTail(ch,fr,clip,dur,go,{qm,qi,rot,arc,yawOf,limbs,cols,calm}){
 const J=ch.joints,I=[0,0,0,1],t=ch.tail,F=fr.length;if(!t||!J.Tail1)return;
 const nat=NATURE[t.who=='elnae'?'aviano':t.who]||NATURE.otro,BN=nat.stiff||BEND,name=moodOf(t,clip),m0=MOODS[name],/* a fan of feathers hardly leans aside */m=nat.side?{...m0,out:[m0.out[0]*nat.side,-.5,-1],end:[m0.end[0]*nat.side,m0.end[1]*.5-.4,-1],to:[m0.to[0]*nat.side,m0.to[1]*.5-.38,-.62],sway:[m0.sway[0]*.4,m0.sway[1],m0.sway[2]]}:m0,hv=nat.heavy,/* in a fight the tail balances the blow: it has no strength left to play */en=/Ataque|Combo/.test(clip)?min(t.energy,1):t.energy,amp=nat.amp*en,V=TAIL.map((b,i)=>sub(J[TAILS[i+1]],J[b])),len=V.map(v=>hypot(...v)),k=N-(t.keep||0),L=len.slice(0,k).reduce((a,b)=>a+b,0),girth=t.girth||(()=>.012);
 const cyc=max(1,Math.round(dur*m.hz*nat.pace*(en>1?1+(en-1)*.5:1))),fast=max(1,Math.round(dur*4.2)),w=hv*.55,fight=/Ataque|Combo/.test(clip);
 // legs, trunk and hanging cloth, as round posts the tail goes around
 const posts=f=>{const o=limbs(f).map(p=>[p[0],p[1],p[2],p[3]]),a=f.X.Hips,b=f.X.Chest,h=f.X.Head;for(const u of[.15,.5,.9])o.push([...mix(a,b,u),.095]);o.push([...mix(b,h,.35),.10],[h[0],h[1]+.05,h[2],.10]);return o};
 const goal=fr.map((f,i)=>{const T=i/F,ph=TAU*cyc*T,y=yawOf(f.G.Hips),P=add(f.X.Hips,rot(f.G.Hips,sub(J.Tail1,J.Hips)));
  /* what lies on the floor drags: it gestures less */const sw=amp*(1-.65*ss((.40-(P[1]/L+m.to[1]+t.aim[1]*.7))/.3));
  let s=sin(ph);if(m.snap)s=tanh(s*2.4)/tanh(2.4);const s2=m.twice?sin(2*ph+.6):sin(ph*2+1)*.5,br=.86+.14*sin(TAU*T+.7),q=m.shake?m.shake*(1+.5*sin(TAU*T))*min(1.5,en):0;
  let to=[m.to[0]+m.sway[0]*sw*s*br,m.to[1]*(m.to[1]>0?1-w:1)-(m.to[1]>-.3?w*.36:0)+m.sway[1]*sw*s2,m.to[2]-(m.to[1]>0?w*.30:0)+m.sway[2]*sw*cos(ph)];
  to=add(to,[q*sin(TAU*fast*T),q*sin(TAU*fast*T+1.9),0]);to=add(to,[t.aim[0]*.6,t.aim[1]*.7,t.aim[2]*(t.aim[2]>0?-.5:-.3)]);
  // moving on, it streams behind; a blow is balanced by the tail
  if(go){const g=min(.6,.18+go*.28);to=mix(to,[to[0]*.7,max(-.30,to[1]*.6)+.06*go,-.86],g)}
  let W=mul(rot(y,to),L);{const v=sub(f.X.Chest,f.X.Hips),r=(1+hv*.8)*(fight?1.3:.8);W=add(W,[-v[0]*r,0,-v[2]*r])}
  /* close to the floor it lies down behind */{const lo=.035-P[1];if(W[1]<lo){const e=(lo-W[1])*1.1,b=rot(y,[.15,0,-1]);W=[W[0]+b[0]*e,lo,W[2]+b[2]*e]}}
  /* a long tail that comes down to the floor trails behind instead of heaping up */let low=0;{low=ss((.32-(P[1]+W[1])/L)/.2);const need=L*(.45+.40*low),b=rot(y,[.12,0,-1]);for(let i=0;i<12&&hypot(...W)<need;i++)W=add(W,mul(b,(need-hypot(...W))*1.0+.004))}
  const d=hypot(...W),R=L*.955;if(d>R)W=mul(W,R/d);if(d<L*.22)W=mul(nrm(d<1e-5?[0,0,-1]:W),L*.22);
  const lag=sin(ph-.9),a=nrm(rot(y,add(m.out,[m.sway[0]*sw*.7*sin(ph+.5)+t.aim[0]*.3,-w*.5+t.aim[1]*.5,0]))),e=nrm(rot(y,add(m.end,[m.sway[0]*sw*1.3*lag,-w*.6*(m.end[1]>0),-w*.4])));
 /* and its end rests there */const lie=nrm(rot(y,[.2+m.sway[0]*sw*.5*lag,-.1,-1])),e2=nrm(mix(e,lie,low));
  return{P,b:nrm(rot(y,[0,-.25,-1])),C:curve(P,add(P,W),a,e2,len.slice(0,k),{arc,rot}),posts:posts(f),cols:cols?cols(f):[],h:f.X.Hips}});
 // each joint is a weight on a spring towards that curve; the further out, the later it arrives
 const sb=max(2,Math.ceil(dur/F*120)),dt=dur/F/sb,turns=max(2,Math.ceil(2.4/dur)),fast_=fight||dur<1.2?1.25:1;let x=goal[0].C.map(p=>[...p]),v=x.map(()=>[0,0,0]);
 const clear=(p,i,g,r)=>{for(const o of g.posts){const dy=p[1]-o[1];if(abs(dy)>.085)continue;const R=o[3]*.92+r,dx=p[0]-o[0],dz=p[2]-o[2],l=hypot(dx,dz);if(l<R){const n=l>1e-4?[dx/l,dz/l]:[0,-1];const b=nrm([n[0],0,n[1]-.6]);const z=l>R*.45?n:[b[0],b[2]];p=[o[0]+z[0]*R,p[1],o[2]+z[1]*R]}}
   for(const c of g.cols){const a=nrm([p[0]-g.h[0],0,p[2]-g.h[2]]);if(a[0]*c.n[0]+a[2]*c.n[2]<.90)continue;for(let j=0;j<2;j++){const A=c.p[j],B=c.p[j+1];if(p[1]>A[1]+.01||p[1]<B[1]-.02)continue;const q=mix(A,B,sat((A[1]-p[1])/max(.01,A[1]-B[1]))),e=(q[0]-p[0])*c.n[0]+(q[2]-p[2])*c.n[2]+r+.014;if(e>0)p=[p[0]+c.n[0]*e,p[1],p[2]+c.n[2]*e]}}
   return p[1]<r+.006?[p[0],r+.006,p[2]]:p};
 for(let n=0;n<=F*turns;n++){const A=goal[(n+F-1)%F],B=goal[n%F];for(let j=1;j<=sb;j++){const u=j/sb,g=u<.5?A:B,bk=nrm(mix(A.b,B.b,u));x=x.map((p,i)=>{const to=mix(A.C[i],B.C[i],u);if(!i){v[0]=[0,0,0];return to}const s=i/k,K=(230-150*s)*(1-hv*.45)*fast_,D=2*sqrt(K)*(.62+hv*.18);v[i]=add(mul(v[i],Math.exp(-D*dt)),mul(sub(to,p),K*dt));return add(p,mul(v[i],dt))});
   const x0=x.map(p=>[...p]);for(let it=0;it<3;it++)for(let i=1;i<=k;i++){const p=i>1?clear(x[i],i,g,girth(i/N)):x[i];const a=i>1?nrm(sub(x[i-1],x[i-2])):bk;let d=within(nrm(sub(p,x[i-1])),a,i>1?BN:ROOT);const lo=land((girth(i/N)+.006-x[i-1][1])/len[i-1]);if(d[1]<lo&&lo<1){const h=hypot(d[0],d[2]),q=sqrt(1-lo*lo);d=h>1e-3?[d[0]*q/h,lo,d[2]*q/h]:[bk[0]*q,lo,bk[2]*q]}x[i]=add(x[i-1],mul(d,len[i-1]))}
   v=v.map((q,i)=>add(q,mul(sub(x[i],x0[i]),.35/dt*.2)));v=v.map(q=>{const l=hypot(...q);return l>4?mul(q,4/l):q})}
  if(n>=F*(turns-1)&&n<F*turns)goal[n%F].x=x.map(p=>[...p]);if(n==F*turns){goal.end=x.map(p=>[...p])}}
 // the last frames lean on the start of the next turn, so the clip closes
 {const e=goal[0].x.map((p,i)=>sub(goal.end[i],p));goal.forEach((g,i)=>g.x=g.x.map((p,j)=>sub(p,mul(e[j],i/F))))}
 // freed from behind a leg it slides past instead of jumping: a move or a turn too fast for one frame is shared with its neighbours,
 // and every correction keeps the length of each piece and stays over the floor
 {const cap=(fight?7:5)*dur/F,TURN=cos(.30),dir=(g,j)=>nrm(sub(g.x[j+1],g.x[j])),lay=g=>{g.x[0]=g.P;for(let i=1;i<=k;i++){let d=nrm(sub(g.x[i],g.x[i-1]));if(i>1)d=within(d,nrm(sub(g.x[i-1],g.x[i-2])),BN*1.15);const lo=land((girth(i/N)+.006+(fight?.014:0)-g.x[i-1][1])/len[i-1]);if(d[1]<lo&&lo<1){const h=hypot(d[0],d[2])||1,q=sqrt(1-lo*lo);d=[d[0]*q/h,lo,d[2]*q/h]}g.x[i]=add(g.x[i-1],mul(d,len[i-1]))}};
  goal.forEach(lay);const fast=(a,b)=>{for(let j=1;j<=k;j++)if(hypot(...sub(sub(a.x[j],a.P),sub(b.x[j],b.P)))>cap)return true;for(let j=0;j<k;j++){const u=dir(a,j),v=dir(b,j);if(u[0]*v[0]+u[1]*v[1]+u[2]*v[2]<TURN)return true}return false};
  for(let n=0;n<160;n++){const hot=new Set();for(let i=0;i<F;i++)if(fast(goal[i],goal[(i+1)%F]))for(let q=-2;q<4;q++)hot.add((i+q+F)%F);if(!hot.size)break;const o=goal.map(g=>g.x.map(p=>sub(p,g.P)));for(const i of hot){const a=o[(i+F-1)%F],b=o[(i+1)%F];goal[i].x=o[i].map((p,j)=>add(goal[i].P,add(mul(p,.5),mul(add(a[j],b[j]),.25))));lay(goal[i])}}}
 fr.forEach((f,i)=>{let G=f.G.Hips,p=goal[i].P;TAIL.forEach((b,j)=>{const g0=G;if(j<k){const d=nrm(sub(goal[i].x[j+1],goal[i].x[j]));G=qm(arc(nrm(rot(G,V[j])),d),G)}else{const a=.10*amp*sin(TAU*cyc*i/F-j*.8);G=qm(G,[0,0,sin(a/2),cos(a/2)])}f.Q[b]=qm(qi(g0),G);f.G[b]=G;f.X[b]=p;p=add(p,rot(G,V[j]))});f.Q.TailTip=I;f.G.TailTip=G;f.X.TailTip=p});
 // the very end carries nothing after it: its own turn is spread too
 if(k==N){const b=TAIL[N-1],q=calm(fr.map(f=>f.Q[b]),.6);fr.forEach((f,i)=>{f.Q[b]=q[i];f.G.TailTip=f.G[b]=qm(f.G[TAIL[N-2]],q[i]);f.X.TailTip=add(f.X[b],rot(f.G[b],V[N-1]))})}
 // a curl turns with its base, never all at once
 if(k<N){const b0=TAIL[k],q=calm(fr.map(f=>qm(qi(f.G.Hips),f.G[b0])),25*dur/F),own=fr.map(f=>TAIL.map(b=>f.Q[b])),lay=(f,i,an,ax)=>{let G=qm(f.G.Hips,q[i]),up=f.G[TAIL[k-1]],p=f.X[b0],low=[0,9,0];if(an){const c=sin(an/2);G=qm([ax[0]*c,ax[1]*c,ax[2]*c,cos(an/2)],G)}for(let j=k;j<N;j++){const b=TAIL[j];if(j>k)G=qm(up,own[i][j]);else f.Q[b]=qm(qi(up),G);f.G[b]=G;f.X[b]=p;p=add(p,rot(G,V[j]));if(p[1]<low[1])low=p;up=G}f.G.TailTip=up;f.X.TailTip=p;return low};
  const low=fr.map((f,i)=>lay(f,i,0)),w=low.reduce((a,p,i)=>p[1]<low[a][1]?i:a,0);
  /* a curl that would sink into the floor tips up on its first joint, by the same angle in the whole clip */
  if(low[w][1]<-.008){const d=sub(low[w],fr[w].X[b0]),h=hypot(d[0],d[2])||1,ax=[-d[2]/h,0,d[0]/h];for(let an=.04;an<1.2;an+=.04)if(Math.min(...fr.map((f,i)=>lay(f,i,an,ax)[1]))>.002)break}}
 return name}
