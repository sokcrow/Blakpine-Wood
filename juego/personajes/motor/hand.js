// hand.js — an open hand: palm, four fingers and a thumb in one closed mesh of quads, and the shapes it can take.
// Lengths are measured in hand widths (W). Local axes: d along the hand, z towards the thumb side, p out of the palm.
export const FINGERS=['Index','Middle','Ring','Pinky'];
export const HANDBONES=[...FINGERS.flatMap(f=>[f,f+'Tip']),'ThumbTip'];
const LEN=[.70,.77,.71,.56],KNUCKLE=[.755,.785,.755,.69],THUMB=[.70,.62,.20],nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},T0=nrm(THUMB),lerp=(a,b,t)=>a+(b-a)*t;
// build of a hand: y thickness, z width, len fingers, f girth of the fingers, tip how blunt they end. Women have finer hands
// with longer fingers that narrow to the tip; rough peoples have thicker ones, and theirs are still finer on women
export const PLAIN={y:1,z:1,len:1,f:1,tip:1};const FINE={y:.84,z:.85,len:1.09,f:.90,tip:.74},ROUGH={y:.13,z:.08,len:-.07,f:.10,tip:.17};
export const handStyle=(fem,rough=0)=>{const o={},b=fem?FINE:PLAIN;for(const k in b)o[k]=b[k]+ROUGH[k]*rough;o.fine=fem?1:0;return o};
export function handOf(D,m){const q_=D.handStyle||PLAIN,a=D.arm[5],h=D.hand[1],W=D.hand[0][4]-D.hand[0][5],C=[(a[0]+a[2])/2,(a[1]+a[3])/2,(a[4]+a[5])/2],e=nrm([(h[0]+h[2])/2-C[0],(h[1]+h[3])/2-C[1]]);
 // a = along, u = out of the palm, v = towards the thumb, all in hand widths
 const fan=a=>1+(q_.fan||0)*Math.max(0,a-.70);/* webbed hands keep their fingers apart */
 const at=(a,u,v)=>{u*=q_.y;v*=q_.z*fan(a);if(a>.755)a=.755+(a-.755)*q_.len;return[m*(C[0]+W*(e[0]*a-e[1]*u)),C[1]+W*(e[1]*a+e[0]*u),C[2]+W*v]};
 const flat=(a,w,t)=>[[0,1],[-1,.62],[-1.1,0],[-1,-.62],[0,-1],[1,-.62],[1.05,0],[1,.62]].map(([u,v])=>at(a,u*t,v*w));
 // two rows of knuckles: five points on the back of the hand, five on the palm
 const ten=(a,w,t,k)=>[...[0,1,2,3,4].map(i=>at(k?k[i]:a,-t*[.82,1,1.05,1,.78][i],w*V5[i])),...[4,3,2,1,0].map(i=>at((k?k[i]:a)-.02,t*[.85,1,1,1,.85][i],w*V5[i]))];
 const // three fingers and a thumb: the place of the fourth is a closed edge of the palm
 T3=q_.three,V5=T3?[1,.42,-.16,-.74,-1]:[1,.5,0,-.5,-1],K=[KNUCKLE[0]-.01,...[0,1,2].map(i=>(KNUCKLE[i]+KNUCKLE[i+1])/2),KNUCKLE[3]-.02],w=.405,cell=i=>w*(V5[i]+V5[i+1])/2;
 // back to local axes, for the drawing
 const inv=q=>{const x=(q[0]*m-C[0])/W,y=(q[1]-C[1])/W;let a=x*e[0]+y*e[1];if(a>.755)a=.755+(a-.755)/q_.len;return[a,(y*e[0]-x*e[1])/q_.y,(q[2]/W-C[2]/W)/q_.z/fan(a)]};
 return{at,inv,W,fan,style:q_,rows:[flat(.17,.375,.20),flat(.50,.42,.185)],p1:flat(.17,.375,.20),p2:ten(.46,.41,.175),k:ten(0,w,.150,K),cell,
  joints:s=>{const J={};J['Fingers'+s]=at(.76,0,0);J['Grip'+s]=at(.70,.30,0);FINGERS.forEach((f,i)=>{J[f+s]=at(KNUCKLE[i],0,cell(i));J[f+'Tip'+s]=at(KNUCKLE[i]+LEN[i]*.5,0,cell(i)*.97)});J['Thumb'+s]=at(.24,.05,.27);J['ThumbTip'+s]=at(...tp(.44,0,0));return J}}}
// a point of the thumb: l along it, a across it (towards the fingers), b towards the back of the hand
const tp=(l,a,b)=>{const S=nrm([T0[1],-T0[0],0]),N=[0,0,-1];return[.24+T0[0]*l+S[0]*a+N[0]*b,.05+T0[2]*l+S[2]*a-b,.27+T0[1]*l+S[1]*a]};
export function hand(g,wrist,h,s,fl){const{f:ff,tip:ft}=h.style,n0=g.F.length,Ha='Hand'+s,tag={z:'mano',s},f=(q,t)=>g.face(q,'brazo',{...tag,...t},fl),p1=g.ring(h.p1,Ha),p2=g.ring(h.p2,Ha),
  k=h.k.map((p,i)=>{const r=i<5?i:9-i,b=i<5?.5:.72,n=[r-1,r].filter(q=>q>=0&&q<(h.style.three?3:4)),w={[Ha]:n.length?b:1};for(const q of n)w[FINGERS[q]+s]=(1-b)/n.length;return g.add(p,w)});
 g.loft([wrist,p1],'brazo',{tag,flip:fl});
 for(let i=0;i<7;i++){if(i==3)continue;const j=i>3?i+2:i;f([p1[i],p2[j],p2[j+1],p1[i+1]])}
 // the side of the little finger: one edge at the wrist opens into three at the knuckles
 {const A=p1[3],B=p1[4],[a,b,c,d]=[3,4,5,6].map(i=>p2[i]),mid=(i,j,t)=>g.px[i].map((v,q)=>lerp(v,g.px[j][q],t)),x=g.add(mid(A,b,.55),Ha),y=g.add(mid(B,c,.55),Ha);f([A,x,y,B]);f([A,a,b,x]);f([x,b,c,y]);f([y,c,d,B])}
 for(let i=0;i<10;i++)f([p2[i],k[i],k[(i+1)%10],p2[(i+1)%10]]);
 // fingers grow from the four windows between the knuckles
 if(h.style.three)f([k[6],k[5],k[4],k[3]]);for(let i=0;i<(h.style.three?3:4);i++){const F=FINGERS[i]+s,Fe=FINGERS[i]+'Tip'+s,L=LEN[i],v=h.cell(i),b0=[k[i],k[i+1],k[8-i],k[9-i]],q=i==3?.90:1,sec=(l,w,t,u,W)=>g.ring([[-t,w],[-t,-w],[t,-w],[t,w]].map(([a,c])=>h.at(KNUCKLE[i]+L*l,a+u,v*(1-.03*l)+c/h.fan(KNUCKLE[i]+L*l))),W);
  // points run dorsal-front, dorsal-back, palm-back, palm-front, like the window
  const rows=[b0,sec(.5,.088*q*ff,.098*q*ff,0,{[F]:.5,[Fe]:.5}),sec(.86,.074*q*ff*(1+ft)/2,.078*q*ff*(1+ft)/2,.006,Fe),sec(1,.045*q*ff*ft,.044*q*ff*ft,.016,Fe)];
  for(let r=0;r<3;r++)for(let c=0;c<4;c++){const d=(c+1)%4;f([rows[r][c],rows[r+1][c],rows[r+1][d],rows[r][d]],{r})}f([rows[3][3],rows[3][2],rows[3][1],rows[3][0]])}
 // thumb: from the window left open on the front side of the palm
 {const Th='Thumb'+s,Te='ThumbTip'+s,q=[p1[7],p2[9],p2[0],p1[0]],sec=(l,w,t,W)=>g.ring([[-w,-t],[w,-t],[w,t],[-w,t]].map(([a,b])=>h.at(...tp(l,a,b))),W),rows=[q,sec(.44,.112*ff,.105*ff,{[Th]:.5,[Te]:.5}),sec(.72,.092*ff*(1+ft)/2,.080*ff*(1+ft)/2,Te),sec(.84+(h.style.len-1)*.5,.055*ff*ft,.045*ff*ft,Te)];
  for(let r=0;r<3;r++)for(let c=0;c<4;c++){const d=(c+1)%4;f([rows[r][c],rows[r][d],rows[r+1][d],rows[r+1][c]],{r})}f(rows[3])}
 // drawing: the back of the hand and the palm have a sheet each, 100 units per hand width; sides unfold from the nearer one
 for(let i=n0;i<g.F.length;i++){const F=g.F[i],P=F.f.map(q=>h.inv(g.px[q])),A=P[2].map((v,k)=>v-P[0][k]),B=P[3].map((v,k)=>v-P[1][k]),n=nrm([A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]]),u=P.reduce((a,p)=>a+p[1]/4,0),
  // which way is out: compare with the corners, because one hand mirrors the other
  sg=s=='L'?-1:1,back=n[1]*sg<-.3||(Math.abs(n[1])<=.3&&u<.02);F.chart='mano'+s+(back?'_d':'_p');F.uv=P.map(p=>[p[2]*100+(Math.abs(n[1])<.5?p[1]*30:0),p[0]*100])}}
// a skin between the fingers: thin sheets from the knuckles to the middle joints, hollow at the edge; they bend with both neighbours
export function webs(g,h,s,m,ch){const sheet=(A,B,wa,wb)=>{const n=4,R=[];for(let r=0;r<n;r++){const u=r/(n-1),a=A(u),b=B(u),c=mix(A(u*.74),B(u*.74),.5),t=h.W*.016,up=nrm([m*1,0,0]);
   R.push([g.add(a,wa(u)),g.add(c.map((v,i)=>v+up[i]*t),half(wa(u*.74),wb(u*.74))),g.add(b,wb(u)),g.add(c.map((v,i)=>v-up[i]*t),half(wa(u*.74),wb(u*.74)))])}
  g.loft(R,ch,{flip:m<0});g.cap(R[0],ch,m<0);g.cap([...R.at(-1)],ch,m>0)},mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t)),half=(a,b)=>{const o={};for(const w of[a,b])for(const k in w)o[k]=(o[k]||0)+w[k]/2;return o};
 const F=(i,c,top)=>u=>h.at(KNUCKLE[i]-.05+(LEN[i]*top+.05)*u,.004,h.cell(i)+c),W=(i,top)=>u=>{const l=u*top,k=Math.max(0,Math.min(1,(l-.30)/.4));return u<.05?{['Hand'+s]:.5,[FINGERS[i]+s]:.5}:k?{[FINGERS[i]+s]:1-k,[FINGERS[i]+'Tip'+s]:k}:{[FINGERS[i]+s]:1}};
 for(let i=0;i<3;i++)sheet(F(i,-.05,.82),F(i+1,.05,i==2?.88:.82),W(i,.82),W(i+1,.82));
 // and a smaller one from the thumb to the first finger
 sheet(u=>h.at(...tp(.10+.42*u,.05,0)),u=>h.at(.42+.55*u,.02,h.cell(0)+.03),u=>u>.8?{['Thumb'+s]:.6,['ThumbTip'+s]:.4}:{['Thumb'+s]:1},u=>u<.5?{['Hand'+s]:1}:{['Hand'+s]:.4,['Index'+s]:.6})}
// what is painted on it. o: skin tones {c,p,d,h,nail}, glove {color,line}, wrap {color,line}, robot {color,line}
export function paintHand(x,k,o,T){const{fill,poly,line}=T,v=i=>.405*(1-(i+.5)/2)*100,J=(i,l)=>(KNUCKLE[i]+LEN[i]*l)*100,back=k=='d',th=l=>[27+T0[1]*l*100,24+T0[0]*l*100];
 if(o.glove){const{color,line:ln}=o.glove;fill(x,color);if(back)for(const i of[0,1,2,3])line(x,[[v(i)*.9,38],[v(i),J(i,0)-2]],ln,2.2);else line(x,[[34,30],[8,44],[2,70]],ln,2);for(const i of[0,1,2,3])line(x,[[v(i)-8,J(i,.5)],[v(i)+8,J(i,.5)]],ln,1.8);return}
 if(o.robot){const{color,line:ln}=o.robot;fill(x,color);for(const i of[0,1,2,3]){line(x,[[v(i)-9,J(i,.02)],[v(i)+9,J(i,.02)]],T.ink,2.4);line(x,[[v(i)-9,J(i,.5)],[v(i)+9,J(i,.5)]],T.ink,2.4);line(x,[[v(i),J(i,.10)],[v(i),J(i,.42)]],ln,3)}line(x,[[-40,30],[40,22]],T.ink,2.4);if(back)poly(x,[[-20,36],[20,34],[18,60],[-16,60]],ln);return}
 if(o.talon){const v3=[.71,.13,-.45].map(q=>q*40.5);fill(x,o.c);for(let l=8;l<64;l+=11)for(let a=-40;a<50;a+=13)line(x,[[a+(l%2)*6,l],[a+5+(l%2)*6,l+4],[a+10+(l%2)*6,l]],o.d,1.6);if(back)for(let i=0;i<3;i++)for(let l=0;l<9;l++)line(x,[[v3[i]-8,J(i,l*.11)],[v3[i]+8,J(i,l*.11)]],o.d,1.7);else for(let i=0;i<3;i++)for(const l of[.12,.34,.56])poly(x,[[v3[i]-6,J(i,l)],[v3[i],J(i,l-.05)],[v3[i]+6,J(i,l)],[v3[i],J(i,l+.12)]],o.d);return}
 fill(x,back?o.c:o.p);
 if(back){for(const i of[0,1,2,3]){const e=o.fine?.55:1;poly(x,[[v(i)-7*e,J(i,-.04)],[v(i),J(i,-.04-.10*e)],[v(i)+7*e,J(i,-.04)],[v(i),J(i,-.04+.11*e)]],o.p);if(!o.fine)line(x,[[v(i)-4,J(i,.49)],[v(i)+4,J(i,.49)]],o.d,1.3);const q=i==3?.86:1,a=J(i,.74),b=J(i,.95);if(o.fine)poly(x,[[v(i)-3.9*q,a+2],[v(i)-2.4*q,a-1],[v(i)+2.4*q,a-1],[v(i)+3.9*q,a+2],[v(i)+3.4*q,b],[v(i)+1.2*q,b+4],[v(i)-1.2*q,b+4],[v(i)-3.4*q,b]],o.nail);else poly(x,[[v(i)-4.6*q,a+2],[v(i)-3*q,a],[v(i)+3*q,a],[v(i)+4.6*q,a+2],[v(i)+4*q,b],[v(i)-4*q,b]],o.nail)}
  const[a,b]=[th(.60),th(.80)],w=[T0[0]*5.4,-T0[1]*5.4];poly(x,[[a[0]-w[0],a[1]-w[1]],[a[0]+w[0],a[1]+w[1]],[b[0]+w[0]*.7,b[1]+w[1]*.7],[b[0]-w[0]*.7,b[1]-w[1]*.7]],o.nail)}
 else{poly(x,[[44,12],[20,16],[9,34],[14,52],[34,48],[60,40],[60,16]],o.c);line(x,[[24,14],[8,32],[12,56],[30,58]],o.d,1.8);line(x,[[-36,60],[-12,58],[14,68]],o.d,1.6);line(x,[[-34,48],[0,46],[26,56]],o.d,1.4);for(const i of[0,1,2,3])for(const l of[.12,.5])line(x,[[v(i)-7,J(i,l)],[v(i)+7,J(i,l)]],o.d,1.3)}
 if(o.wrap){const{color,line:ln}=o.wrap;poly(x,[[-120,-60],[120,-60],[120,30],[34,40],[30,72],[-60,70],[-120,70]],color);line(x,[[34,40],[30,72],[-60,70]],T.ink,2);for(let j=-6;j<70;j+=12)line(x,[[-60,j+8],[60,j-6]],ln,1.8)}}
// ---- shapes. Each finger bends twice (radians), then how far the fingers open, and where both joints of the thumb point [along, to its side, out of the palm]
const sh=(i,m,r,p,open,t1,t2)=>[...i,...m,...r,...p,open,...t1,...t2];
export const SHAPES={
 // hands with a skin between the fingers rest open
 palmeada:sh([.10,.18],[.14,.22],[.18,.26],[.20,.30],.16,[.68,.68,.26],[.80,.52,.22]),
 natural:sh([.18,.30],[.26,.38],[.34,.44],[.40,.48],.05,[.80,.52,.32],[.92,.26,.30]),
 abierta:sh([-.04,.06],[0,.05],[0,.06],[-.02,.08],.20,[.52,.84,.14],[.62,.76,.10]),
 firme:sh([.03,.05],[.03,.05],[.04,.05],[.05,.06],0,[.88,.36,.26],[.98,.05,.20]),
 puno:sh([1.42,1.78],[1.48,1.78],[1.50,1.78],[1.52,1.76],-.02,[.62,.30,.76],[.30,-.55,.62]),
 suelto:sh([.85,1.10],[.92,1.12],[.98,1.14],[1.04,1.12],0,[.70,.34,.62],[.66,-.20,.62]),
 agarre:sh([1.12,1.52],[1.18,1.52],[1.24,1.52],[1.30,1.50],0,[.50,.42,.80],[.52,-.30,.70]),
 senalar:sh([.02,.04],[1.40,1.74],[1.46,1.74],[1.50,1.72],0,[.62,.20,.78],[.40,-.50,.60]),
 paz:sh([.0,.04],[.0,.04],[1.40,1.74],[1.46,1.72],.42,[.62,.10,.80],[.40,-.75,.50]),
 pulgar:sh([1.42,1.76],[1.46,1.76],[1.48,1.76],[1.50,1.74],0,[.12,1,.05],[.0,1,-.06]),
 cadera:sh([.30,.30],[.32,.34],[.36,.36],[.40,.38],.08,[.72,.66,.20],[.84,.50,.24]),
 pensar:sh([.30,.34],[1.02,1.40],[1.20,1.50],[1.30,1.50],0,[.60,.66,.44],[.86,.40,.30])};
