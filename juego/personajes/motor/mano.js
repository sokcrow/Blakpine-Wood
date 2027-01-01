// mano.js — the hand of grown humans: a slightly hollow palm nearly as wide as long, full at the root of the thumb; four fingers of
// different length, thick where they start and round at the tip, that rest side by side; and a thumb that starts low, near the wrist, turned
// towards the palm. Other peoples and the young keep the hand of hand.js. Same bones, same names of shapes.
// Lengths are shares of the whole hand (from the wrist to the tip of the middle finger). Local axes: a along, u out of the palm, v towards the thumb.
import {FINGERS} from './hand.js';
const lerp=(a,b,t)=>a+(b-a)*t,nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// knuckles, tips, both folds, and how much each finger leans towards the middle one at its tip
const KN=[.490,.512,.490,.448],TIP=[.935,1,.945,.815],FOLD=[.46,.755],LEAN=.80,SIZE=[1,1.04,1,.86];
// thumb: where it starts, where it points, and its joints
const B0=[.125,.036,.125],T0=nrm([.78,.32,.54]),TH={root:.11,mid:.225,end:.375,pad:.480,tip:.520},TWIST=.85;
const N0=(q=>nrm(q))([0,-1,0].map((v,i)=>v+T0[i]*T0[1])),S0=(q=>dot(q,[0,0,-1])<0?q.map(v=>-v):q)(cross(T0,N0)),N=N0.map((v,i)=>v*Math.cos(TWIST)-S0[i]*Math.sin(TWIST)),S=S0.map((v,i)=>v*Math.cos(TWIST)+N0[i]*Math.sin(TWIST));
export const THUMB=[T0[0],T0[2],T0[1]];/* along, to its side, out of the palm: what the rig turns from */
// build: L length, w half width of the palm, t thickness, f girth of the fingers, tip how blunt they end
const HER={L:143,w:.228,t:.96,f:1.02,tip:1.0},HIM={L:134,w:.262,t:1.10,f:1.20,tip:1.08},/* a child's: small, with short soft fingers */KID={L:132,w:.272,t:1.42,f:1.34,tip:1.34,len:.97,round:1};
const GIRTH={musculoso:1.09,robusto:1.12,atletico:1,esbelto:.95,delgada:.96,esbelta:.96,esbelta_joven:.97};
export const manoStyle=(fem,build,k=1)=>{if(build=='nino')return{...KID,L:KID.L*k,fine:1};const o={...(fem?HER:HIM)},g=GIRTH[build]||1;o.w*=lerp(1,g,.6);o.t*=g;o.f*=g;o.L*=k;return{...o,fine:fem?1:0}};
// paint sheets, in units of a hand of 130: the body of the hand lies at its place; every finger and the thumb unroll into a strip of their own
const U=130,FX=i=>(1.5-i)*54,FY=100,TX=142,TY=4,HALF=[0,7,14,21],THALF=[0,10,19,28];
export function manoOf(D,m){const q=D.mano,a=D.arm[5],h=D.hand[1],L=q.L,C=[(a[0]+a[2])/2,(a[1]+a[3])/2,(a[4]+a[5])/2],e=nrm([(h[0]+h[2])/2-C[0],(h[1]+h[3])/2-C[1]]);
 const at=(a,u,v)=>[m*(C[0]+L*(e[0]*a-e[1]*u)),C[1]+L*(e[1]*a+e[0]*u),C[2]+L*v],inv=p=>{const x=(p[0]*m-C[0])/L,y=(p[1]-C[1])/L;return[x*e[0]+y*e[1],y*e[0]-x*e[1],(p[2]-C[2])/L]};
 const wrist=Math.hypot(a[0]-a[2],a[1]-a[3])/2/L,wz=(a[4]-a[5])/2/L,flat=(a,w,t,s=0)=>[[0,1],[-1,.62],[-1.1,0],[-1,-.62],[0,-1],[1,-.62],[1.05,0],[1,.62]].map(([u,v])=>at(a,u*t,v*w+s));
 // two rows of knuckles: the back is an arch, highest at the middle finger, and the palm hollow between both edges
 const V5=[1,.5,0,-.5,-1],ten=(a,w,t,k,s=0)=>[...V5.map((v,i)=>at(k?k[i]:a,[.030,-.72*t,-1.05*t,-.80*t,.020][i]-(i%4?0:.40*t),w*v+s)),...V5.map((_,j)=>{const i=4-j;return at((k?k[i]:a)+(k?.012:0),t*[.62,.86,.80,.92,.66][i]+(i%4?0:.018),w*V5[i]+s)})];
 const K=[.462,.553,.560,.532,.425],w=q.w,cell=i=>w*(V5[i]+V5[i+1])/2,lean=(i,l)=>cell(i)*(1-(1-LEAN)*l),t1=lerp(wrist,.078*q.t,.55),w1=lerp(wz,w,q.round?.36:.42);
 // a point of the thumb: l along it, a across it towards the fingers, b towards its nail
 const tp=(l,a,b)=>at(...[0,1,2].map(i=>B0[i]+T0[i]*l+S[i]*a+N[i]*b));
 return{at,inv,tp,W:L,L,style:q,rows:[flat(.105,w1,t1,.004),flat(.32,w*1.0,.072*q.t)],p1:flat(.105,w1,t1,.004),p2:ten(.30,w*(q.round?.93:.95),.068*q.t),k:ten(0,w,.056*q.t,K),cell,lean,K,
  joints:s=>{const J={},t=q.f;J['Fingers'+s]=at(.49,0,0);J['Grip'+s]=at(.475,.185*lerp(1,q.t,.6),0);FINGERS.forEach((f,i)=>{const n=(TIP[i]-KN[i])*(q.len||1);/* every fold turns on the palm side, like a hinge: the back of the finger keeps its thickness when it closes */J[f+s]=at(KN[i]+.012,.022,cell(i));J[f+'Tip'+s]=at(KN[i]+n*FOLD[0],.034*t,lean(i,FOLD[0]));J[f+'End'+s]=at(KN[i]+n*FOLD[1],.027*t,lean(i,FOLD[1]));J['~'+f+'0'+s]=at(KN[i],0,cell(i));J['~'+f+'1'+s]=at(KN[i]+n*.5,0,lean(i,.5))});J['~Thumb0'+s]=J['Thumb'+s]=tp(.03,0,0);J['~Thumb1'+s]=tp(TH.end,0,0);J['ThumbTip'+s]=tp(.275,0,0);return J}}}
// where the middle of a handle of radius r lies
export const gripOf=(h,r)=>h.at(.475,r/h.L+.054,0);
// a hand closed on a handle: every joint folds until its bone touches it. Returns the list of the shapes, with the last fold of each finger written out
export function cerrar(J,s,c,r){const sub=(a,b)=>a.map((v,i)=>v-b[i]),H='Hand'+s,d=nrm(sub(J['Fingers'+s],J[H])),m=s=='L'?1:-1,p=[m*d[1],-m*d[0],0],L=c.L,to=q=>{const v=sub(q,J[H]);return[dot(v,d),dot(v,p),v[2]]},O=to(J['Grip'+s]),v=[],end=[];
 for(const f of FINGERS){const P=['','Tip','End'].map(k=>to(J[f+k+s])),l=[0,1].map(i=>Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1])),R=r+.019*L*c.f;let a=P[0][0],u=P[0][1],last=0;const A=[];for(let i=0;i<3;i++){const x=O[0]-a,y=O[1]-u,D=Math.hypot(x,y);let t=Math.acos(Math.min(1,R/D))-Math.atan2(x,y);while(t<last-1)t+=Math.PI*2;t=Math.min(Math.max(t,last),last+1.95);A.push(t-last);last=t;if(i<2){a+=Math.cos(t)*l[i];u+=Math.sin(t)*l[i]}}v.push(A[0],A[1]);end.push(A[2])}
 // the thumb goes round the other side and lies over the fingers
 const B=to(J['Thumb'+s]),R=r+.052*L*c.f,T=[O[0]-R*.80,O[1]+R*.62,.150*L],E=[O[0]+R*.10,O[1]+R*1.12,.045*L],dir=(a,b)=>{const q=nrm(sub(b,a));return[q[0],q[2],q[1]]};return[...v,0,...dir(B,T),...dir(T,E),...end]}
export function mano(g,wrist,h,s,fl){const q_=h.style,q=q_,ff=q.f,ft=q.tip,Ha='Hand'+s,Th='Thumb'+s,Te='ThumbTip'+s,ink=g.inkW??=[],n0=g.F.length,tag={z:'mano',s};
 const f=(q,t,uv,ch)=>{/* the other hand is cut along the same diagonals */if(fl&&t?.wrist==null){q=[q[3],q[0],q[1],q[2]];if(uv)uv=[uv[3],uv[0],uv[1],uv[2]]}g.face(q,'brazo',{...tag,...t},fl);const F=g.F.at(-1);if(uv){F.chart='mano'+s+'_'+(ch||'d');F.uv=F.f.map(i=>uv[q.indexOf(i)]);F.done=1}},p1=g.ring(h.p1,Ha),p2=g.ring(h.p2,Ha),
  between=(i,j,t,w,u=0,a=0,z=0)=>{const A=h.at(a,u,z),O=h.at(0,0,0);return g.add(g.px[i].map((v,c)=>lerp(v,g.px[j][c],t)+A[c]-O[c]),w||Ha)},
  kw=(ns,b)=>{const w={[Ha]:ns.length?b:1};for(const q of ns)w[FINGERS[q]+s]=(1-b)/ns.length;return w},k=h.k.map((p,i)=>{const r=i<5?i:9-i;return g.add(p,kw([r-1,r].filter(q=>q>=0&&q<4),i<5?.42:.66))});
 // the wrist band is marked: engine/sculpt.js joins the finer arm to it
 for(let i=0;i<8;i++)f([wrist[i],p1[i],p1[(i+1)%8],wrist[(i+1)%8]],{wrist:i});
 // the palm in two bands: the line between them carries the ball of the thumb, the heel of the hand and the arch of the back
 let d3,x_,y_;{const W={[Ha]:.70,[Th]:.30},d=[between(p1[0],p2[0],.5,W,-.004,0,.008),between(p1[1],p2[1],.5,0,-.010),between(p1[2],p2[2],.5,0,-.012),between(p1[3],p2[3],.5,0,-.010,0,-.050)],[A,B]=[p1[3],p1[4]],
   e3=between(B,p2[6],.5,0,.020,0,-.058),x=between(d[3],p2[4],.5,0,0,0,-.004),y=between(e3,p2[5],.5,0,0,0,-.004),m5=between(p1[5],p2[7],.5,0,.010),m6=between(p1[6],p2[8],.5,0,.016),m7=between(p1[7],p2[9],.5,W,.038,.012,.004);
  [d3,x_,y_]=[d[3],x,y];for(const i of[p2[9],d[0],m7])ink[i]=-.2;ink[p2[0]]=.45;for(const i of[p1[0],p1[7]])ink[i]=.6;
  for(let i=0;i<3;i++){f([p1[i],d[i],d[i+1],p1[i+1]]);f([d[i],p2[i],p2[i+1],d[i+1]])}
  // the side of the little finger: one edge at the wrist opens into three before the knuckles
  f([A,d[3],e3,B]);f([d[3],x,y,e3]);f([d[3],p2[3],p2[4],x]);f([x,p2[4],p2[5],y]);f([y,p2[5],p2[6],e3]);
  const q=[e3,m5,m6,m7];for(let i=0;i<3;i++){f([p1[4+i],q[i],q[i+1],p1[5+i]]);f([q[i],p2[6+i],p2[7+i],q[i+1]])}
  // thumb: six sides from the window left open on the front of the palm; a ring of flesh at its root, two joints and a round pad
  const sec=(l,w,t,W)=>g.ring([[-w,-.55*t],[0,-1.10*t],[w,-.55*t],[w,.55*t],[0,1.0*t],[-w,.55*t]].map(([a,b])=>h.tp(l,a*ff,b*ff)),W),
   win=[p1[7],m7,p2[9],p2[0],d[0],p1[0]],mid=sec(TH.mid,.060,.055,{[Th]:.72,[Te]:.28}),/* the flesh of the root lies between the palm and the first joint, a little fuller than a straight line */
   half=win.map((q,j)=>g.px[q].map((v,c)=>lerp(v,g.px[mid[j]][c],.52))),mc=half.reduce((o,p)=>o.map((v,c)=>v+p[c]/6),[0,0,0]),root=g.ring(half.map(p=>p.map((v,c)=>mc[c]+(v-mc[c])*1.10)),{[Ha]:.35,[Th]:.65}),
   R=[win,root,mid,sec(TH.end,.056,.047,Te),...q_.round?[sec(TH.pad-.012,.040*ft,.031*ft,Te),sec(TH.tip-.006,.022*ft,.017*ft,Te)]:[sec(TH.pad,.040*ft,.030*ft,Te)]],_=R[1].forEach((i,j)=>ink[i]=j==2||j==3?.3:.85),tip=g.add(h.tp(TH.tip+(q_.round?.010:-.004),0,-.006),Te),
   // unrolled from the middle of the nail; the seam runs down the pad
   sx=(c,right)=>c==1?(right?THALF[3]:-THALF[3]):{0:-THALF[2],5:-THALF[1],4:0,3:THALF[1],2:THALF[2]}[c],ly=[0,TH.root,TH.mid,TH.end,...q_.round?[TH.pad-.012,TH.tip-.006]:[TH.pad]].map(l=>TY+l*U);
  for(let r=0;r<R.length-1;r++)for(let c=0;c<6;c++){const d=(c+1)%6,rt=c==1;f([R[r][c],R[r][d],R[r+1][d],R[r+1][c]],{r},[[TX+sx(c,rt),ly[r]],[TX+sx(d,rt),ly[r]],[TX+sx(d,rt),ly[r+1]],[TX+sx(c,rt),ly[r+1]]])}
  const T=TY+TH.tip*U;for(const c of[0,2,4]){const L=[c,c+1,(c+2)%6],x=L.map((q,i)=>sx(q,c==2||i==0&&c==1));if(c==0){x[1]=-THALF[3];x[2]=-THALF[3]}f([tip,...L.map(i=>R.at(-1)[i])],{},[[TX+(c==4?0:x[0]*.5),T],...x.map(v=>[TX+v,ly.at(-1)])])}}
 // knuckles: every finger has its own bone standing out on the back and a pad on the palm; the skin sinks between two of them
 const kb=[],kp=[];for(let i=0;i<4;i++){const t=q.t;kb.push(g.add(h.at(KN[i],-(.066-[.010,0,.004,.018][i])*t,h.cell(i)),kw([i],.45)));kp.push(g.add(h.at([.548,.566,.556,.508][i],.062*t-[.004,0,0,.004][i],h.cell(i)),kw([i],.60)))}
 for(const i of[p2[6],p2[8]])ink[i]=-.2;for(const i of[p2[1],p2[2],p2[3],p2[7]])ink[i]=.15;for(const i of[d3,x_,y_])ink[i]=.6;for(const i of[k[1],k[2],k[3],k[6],k[7],k[8]])ink[i]=.35;
 // two fingers share three quads on each face of the hand
 for(const[a,ka,m,b,m2,kc,c,mid]of[[p2[0],k[0],kb[0],k[1],kb[1],k[2],p2[2],p2[1]],[p2[2],k[2],kb[2],k[3],kb[3],k[4],p2[4],p2[3]],[p2[5],k[5],kp[3],k[6],kp[2],k[7],p2[7],p2[6]],[p2[7],k[7],kp[1],k[8],kp[0],k[9],p2[9],p2[8]]]){f([a,ka,m,b]);f([mid,a,b,c]);f([m2,kc,c,b])}
 f([p2[4],k[4],k[5],p2[5]]);f([p2[9],k[9],k[0],p2[0]]);
 for(let i=n0;i<g.F.length;i++){const F=g.F[i];if(F.done)continue;const P=F.f.map(q=>h.inv(g.px[q])),n=nrm(cross(P[2].map((v,k)=>v-P[0][k]),P[3].map((v,k)=>v-P[1][k]))),u=P.reduce((a,p)=>a+p[1]/4,0),back=n[1]*(s=='L'?-1:1)<-.3||(Math.abs(n[1])<=.3&&u<.02);F.chart='mano'+s+(back?'_d':'_p');F.uv=P.map(p=>[p[2]*U+(Math.abs(n[1])<.5?p[1]*30:0),p[0]*U])}
 // fingers: six sides, two folds and a round tip
 for(let i=0;i<4;i++){const F=FINGERS[i]+s,Fe=FINGERS[i]+'Tip'+s,Fd=FINGERS[i]+'End'+s,n=(TIP[i]-KN[i])*(q.len||1),z=SIZE[i]*ff,pt=(l,u,c)=>h.at(KN[i]+n*l,u,h.lean(i,l)+c),
   // points run dorsal-front, back, dorsal-rear, palm-rear, pad, palm-front, like the window. The back of a joint stays with the bone before it, so a closed finger shows a full knuckle
   sec=(l,w,t,u,W,B=W)=>[[-.55*t,w],[-1.08*t,0],[-.55*t,-w],[.55*t,-w],[1.04*t,0],[.55*t,w]].map(([a,c],j)=>g.add(pt(l,a+u,c),j<3?B:W)),
   R=[[k[i],kb[i],k[i+1],k[8-i],kp[i],k[9-i]],sec(FOLD[0],.0475*z,.0470*z,0,{[F]:.5,[Fe]:.5},{[F]:.82,[Fe]:.18}),sec(FOLD[1],.0415*z,.0385*z,.002,{[Fe]:.5,[Fd]:.5},{[Fe]:.75,[Fd]:.25}),...q.round?[sec(.915,.0310*z*ft,.0275*z*ft,.004,Fd),sec(.985,.0180*z*ft,.0160*z*ft,.005,Fd)]:[sec(.945,.0315*z*ft,.0275*z*ft,.004,Fd)]],tip=g.add(pt(q.round?1.01:.995,.006,0),Fd),
   sx=(c,left)=>c==4?(left?-HALF[3]:HALF[3]):{1:0,0:HALF[1],5:HALF[2],2:-HALF[1],3:-HALF[2]}[c],X=FX(i),ly=[0,FOLD[0],FOLD[1],...q.round?[.915,.985]:[.945]].map(l=>FY+l*n*U);
  for(let r=0;r<R.length-1;r++)for(let c=0;c<6;c++){const d=(c+1)%6,L=c==3;f([R[r][c],R[r+1][c],R[r+1][d],R[r][d]],{r},[[X+sx(c,L),ly[r]],[X+sx(c,L),ly[r+1]],[X+sx(d,L),ly[r+1]],[X+sx(d,L),ly[r]]])}
  for(const c of[0,2,4]){const L=[(c+2)%6,c+1,c],x=c==2?[-HALF[3],-HALF[2],-HALF[1]]:L.map(q=>sx(q,0));f([tip,...L.map(q=>R.at(-1)[q])],{},[[X+(c?x[1]:0),FY+n*U],...x.map(v=>[X+v,ly.at(-1)])])}}}
// what is painted on it: skin in two clean planes, a thin line for the nails. o as in hand.js
export function paintMano(x,k,o_,T){const{fill,poly,line}=T,back=k=='d',o={...o_,s:o_.fine?T.under:o_.s},J=(i,l)=>FY+l*(TIP[i]-KN[i])*(o_.len||1)*U,strips=(f)=>{for(let i=0;i<4;i++)f(FX(i),i)},v=i=>.21*(1-(i+.5)/2)*U,kn=i=>KN[i]*U,I=T.ink;
 const plane=(c,c2=c)=>{/* the side away from the light: the edge of the little finger and the hollow side of every finger */
  if(o_.round){/* short full fingers keep one narrow plane */strips((X,i)=>poly(x,[[X-HALF[2]*1.12,J(i,.04)],[X-HALF[1]*1.1,J(i,.12)],[X-HALF[1]*1.1,J(i,1.1)],[X-HALF[2]*1.12,J(i,1.1)]],c));return}
  if(back){strips((X,i)=>poly(x,[[X-HALF[2]*1.1,J(i,.02)],[X-HALF[1]*1.05,J(i,.34)],[X-HALF[1]*.95,J(i,1.1)],[X-30,J(i,1.1)],[X-30,J(i,.02)]],c));poly(x,[[TX+THALF[2],TY-4],[TX+THALF[2]*.8,TY+30],[TX+THALF[2]*.8,TY+74],[TX+36,TY+74],[TX+36,TY-4]],c);
   /* the skin sinks between two knuckles */if(!o_.round)for(const i of[0,1,2]){const a=(v(i)+v(i+1))/2;poly(x,[[a-.4,50],[a-2,62],[a-.6,75],[a+.9,63]],c2)}}};
 if(o.glove){const{color,line:ln}=o.glove;fill(x,color);plane(T.shade(color));if(back){for(const i of[0,1,2,3])line(x,[[v(i)*.9,30],[v(i),kn(i)-6]],ln,1.8)}strips((X,i)=>back&&line(x,[[X-HALF[2],J(i,.47)],[X+HALF[2],J(i,.47)]],ln,1.5));if(!back)line(x,[[27,20],[8,30],[3,48],[10,62]],ln,1.6);return}
 if(o.robot){const{color,line:ln}=o.robot;fill(x,color);if(back){strips((X,i)=>{for(const l of[.03,.46,.755])line(x,[[X-24,J(i,l)],[X+24,J(i,l)]],I,2);line(x,[[X,J(i,.12)],[X,J(i,.38)]],ln,2.6)});for(const l of[.11,.225,.375])line(x,[[TX-32,TY+l*U],[TX+32,TY+l*U]],I,2);poly(x,[[-18,26],[18,24],[16,50],[-14,50]],ln)}line(x,[[-40,20],[40,15]],I,2);return}
 fill(x,o.c);plane(o.s,o.k);
 if(back){const nail=(X,a,b,w)=>line(x,[[X-w,a],[X-w*.98,lerp(a,b,.6)],[X-w*.55,b],[X+w*.55,b],[X+w*.98,lerp(a,b,.6)],[X+w,a],[X+w*.6,a-2.2],[X-w*.6,a-2.2],[X-w,a]],o.d,.9);
  /* short round nails, a tone lighter than the skin */if(o_.round){const n2=(X,a,b,w)=>poly(x,[[X-w*.8,a],[X-w,a+(b-a)*.2],[X-w,a+(b-a)*.7],[X-w*.6,b],[X+w*.6,b],[X+w,a+(b-a)*.7],[X+w,a+(b-a)*.2],[X+w*.8,a]],T.nail||o_.under||o.c);strips((X,i)=>n2(X,J(i,.80),J(i,.96),4.6*(i==3?.86:1)));n2(TX,TY+.405*U,TY+.492*U,7)}else{strips((X,i)=>nail(X,J(i,.83),J(i,.985),4.1*(i==3?.86:1)));nail(TX,TY+.420*U,TY+.500*U,6)}}
 else if(o_.round){/* the full ball of the thumb: one plane under it, and a short fold across the palm */poly(x,[[17,0],[2,5],[-2,28],[6,40],[17,49],[33,50],[31,43],[19,40],[12,30],[9,14]],o.s)}
 else{/* the ball of the thumb throws one clean shade into the hollow of the palm */poly(x,o.fine?/* it goes on from the shade inside the arm */[[21,-14],[16,8],[8,24],[5,40],[9,51],[17,57],[8,59],[-3,52],[-8,38],[-14,20],[-24,8],[-34,-14]]:[[15,10],[7,24],[4,40],[9,52],[18,57],[10,60],[-2,54],[-6,38],[0,20]],o.s);line(x,[[-25,56],[-8,53],[10,60]],o.d,1)}
 if(o.wrap){const{color,line:ln}=o.wrap;poly(x,[[-90,-60],[90,-60],[90,20],[34,28],[32,56],[-60,54],[-90,54]],color);if(o.fine&&!back)poly(x,[[21,-14],[16,8],[8,24],[5,40],[8,55],[-3,52],[-8,38],[-14,20],[-24,8],[-34,-14]],'#'+[.851,.737,.706].map((k,i)=>Math.round(parseInt(color.slice(1+i*2,3+i*2),16)*k).toString(16).padStart(2,'0')).join(''));line(x,[[25,56],[-60,54]],I,1.6);for(let j=-6;j<56;j+=10)line(x,[[-60,j+7],[60,j-5]],ln,1.5)}}
// ---- shapes, as in hand.js: each finger bends twice (radians), how far they open, and where both joints of the thumb point [along, to its side, out of the palm]
const sh=(i,m,r,p,open,t1,t2)=>[...i,...m,...r,...p,open,...t1,...t2];
export const FORMAS={
 natural:sh([.14,.24],[.20,.32],[.27,.40],[.34,.46],0,[.80,.50,.34],[.92,.26,.28]),
 abierta:sh([-.04,.05],[-.02,.04],[-.02,.05],[-.02,.08],.13,[.66,.70,.24],[.80,.58,.12]),
 firme:sh([.04,.06],[.05,.07],[.06,.08],[.08,.10],0,[.90,.28,.32],[.98,.02,.20]),
 puno:sh([1.56,2.16],[1.60,2.18],[1.62,2.16],[1.62,2.12],-.02,[.74,.30,.64],[.60,-.68,.46]),
 suelto:sh([.62,.86],[.70,.92],[.78,.96],[.86,.98],0,[.74,.28,.62],[.80,-.14,.60]),
 agarre:sh([1.05,1.28],[1.10,1.30],[1.16,1.30],[1.22,1.28],0,[.56,.30,.78],[.50,-.36,.78]),
 senalar:sh([.02,.05],[1.60,2.18],[1.62,2.16],[1.62,2.12],0,[.72,.26,.66],[.56,-.70,.46]),
 paz:sh([.0,.04],[.0,.04],[1.62,2.16],[1.62,2.12],.36,[.66,.04,.76],[.40,-.75,.52]),
 pulgar:sh([1.56,2.16],[1.60,2.18],[1.62,2.16],[1.62,2.12],0,[.20,.96,.18],[.06,1,-.04]),
 cadera:sh([.24,.28],[.28,.32],[.33,.36],[.38,.38],.05,[.76,.58,.28],[.86,.44,.26]),
 pensar:sh([.28,.32],[.98,1.30],[1.14,1.40],[1.24,1.40],0,[.66,.58,.46],[.88,.36,.32]),
 taza:sh([.86,1.20],[.94,1.22],[1.02,1.22],[1.10,1.20],0,[.62,.42,.66],[.70,-.10,.70])};
