// hand.js — an open hand: palm, four fingers and a thumb in one closed mesh of quads, and the shapes it can take.
// Lengths are measured in hand widths (W). Local axes: d along the hand, z towards the thumb side, p out of the palm.
export const FINGERS=['Index','Middle','Ring','Pinky'];
export const HANDBONES=[...FINGERS.flatMap(f=>[f,f+'Tip',f+'End']),'ThumbTip'];
// where a finger folds, as a share of its length: the middle joint and the one before the nail
export const FOLD=[.47,.75];
const LEN=[.70,.77,.71,.56],KNUCKLE=[.755,.785,.755,.69],THUMB=[.70,.62,.20],nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},T0=nrm(THUMB),lerp=(a,b,t)=>a+(b-a)*t;
// build of a hand: y thickness, z width, len fingers, f girth of the fingers, tip how blunt they end. Women have finer hands
// with longer fingers that narrow to the tip; rough peoples have thicker ones, and theirs are still finer on women
export const PLAIN={y:1,z:1,len:1,f:1,tip:1};const BROAD={y:1.08,z:1.08,len:.98,f:1.10,tip:1.10},FINE={y:.89,z:.84,len:1.10,f:.88,tip:.78},ROUGH={y:.13,z:.08,len:-.07,f:.10,tip:.17};
export const handStyle=(fem,rough=0)=>{const o={},b=fem?FINE:BROAD;for(const k in b)o[k]=b[k]+ROUGH[k]*rough;o.fine=fem?1:0;return o};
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
  joints:s=>{const J={};J['Fingers'+s]=at(.76,0,0);J['Grip'+s]=at(.70,.30,0);FINGERS.forEach((f,i)=>{/* every fold turns on the palm side, like a hinge: the back of the finger keeps its thickness when it closes */const t=q_.f;J[f+s]=at(KNUCKLE[i],.045,cell(i));J[f+'Tip'+s]=at(KNUCKLE[i]+LEN[i]*FOLD[0],.066*t,cell(i)*.985);J[f+'End'+s]=at(KNUCKLE[i]+LEN[i]*FOLD[1],.054*t,cell(i)*.978)});/* the middle line of every finger, for claws */FINGERS.forEach((f,i)=>{J['~'+f+'0'+s]=at(KNUCKLE[i],0,cell(i));J['~'+f+'1'+s]=at(KNUCKLE[i]+LEN[i]*.5,0,cell(i)*.985)});J['~Thumb0'+s]=at(.24,.05,.27);J['~Thumb1'+s]=at(...tp(.44,0,0));J['Thumb'+s]=at(.24,.05,.27);J['ThumbTip'+s]=at(...tp(.44,.055*q_.f,0));return J}}}
// a point of the thumb: l along it, a across it (towards the fingers), b towards the back of the hand
const tp=(l,a,b)=>{const S=nrm([T0[1],-T0[0],0]),N=[0,0,-1];return[.24+T0[0]*l+S[0]*a+N[0]*b,.05+T0[2]*l+S[2]*a-b,.27+T0[1]*l+S[1]*a]};
export function hand(g,wrist,h,s,fl){const{f:ff,tip:ft,fine=0}=h.style,/* a fine finger narrows along its length and still ends in a round pad */fr=Math.max(ft,lerp(ft,1.03,fine)),n0=g.F.length,Ha='Hand'+s,ink=g.inkW??=[],tag={z:'mano',s},f=(q,t)=>g.face(q,'brazo',{...tag,...t},fl),p1=g.ring(h.p1,Ha),p2=g.ring(h.p2,Ha),NF=h.style.three?3:4,Th='Thumb'+s,Te='ThumbTip'+s,
  // half way between two corners, then out of the palm by u and along the hand by a
  up=(a,u)=>h.at(a,u,0).map((v,q)=>v-h.at(0,0,0)[q]),between=(i,j,t,w,u=0,a=0,z=0)=>g.add(g.px[i].map((v,q)=>lerp(v,g.px[j][q],t)+up(a,u)[q]+(q==2?h.at(0,0,z)[2]-h.at(0,0,0)[2]:0)),w||Ha),
  kw=(ns,b)=>{const w={[Ha]:ns.length?b:1};for(const q of ns)w[FINGERS[q]+s]=(1-b)/ns.length;return w},
  k=h.k.map((p,i)=>{const r=i<5?i:9-i;return g.add(p,kw([r-1,r].filter(q=>q>=0&&q<NF),i<5?.5:.72))});
 // the wrist band is marked: engine/sculpt.js joins the finer arm to it
 for(let i=0;i<8;i++)f([wrist[i],p1[i],p1[(i+1)%8],wrist[(i+1)%8]],{wrist:i});
 // the palm in two bands: the line between them carries the ball of the thumb, the heel of the hand and a slightly arched back
 {const W={[Ha]:.72,[Th]:.28},d=[between(p1[0],p2[0],.5,W,-.012),between(p1[1],p2[1],.5,0,-.022),between(p1[2],p2[2],.5,0,-.026),between(p1[3],p2[3],.5,0,-.018)],[A,B]=[p1[3],p1[4]],
   x=between(A,p2[4],.5,0,0,0,-.022),y=between(B,p2[5],.5,0,0,0,-.022),e1=between(x,p2[4],.5,0,0,0,-.016),e2=between(y,p2[5],.5,0,0,0,-.016),e3=between(B,p2[6],.5,0,.022),m5=between(p1[5],p2[7],.5,0,.014),m6=between(p1[6],p2[8],.5,0,.016),m7=between(p1[7],p2[9],.5,W,.040);
  /* no ink line inside the folds of the hand, a thin one between the knuckles */for(const i of[p2[0],p2[9],d[0],m7])ink[i]=.02;
  for(let i=0;i<3;i++){f([p1[i],d[i],d[i+1],p1[i+1]]);f([d[i],p2[i],p2[i+1],d[i+1]])}
  // the side of the little finger: one edge at the wrist opens into three at the knuckles
  f([A,x,y,B]);f([A,d[3],e1,x]);f([d[3],p2[3],p2[4],e1]);f([x,e1,e2,y]);f([e1,p2[4],p2[5],e2]);f([y,e2,e3,B]);f([e2,p2[5],p2[6],e3]);
  const q=[e3,m5,m6,m7];for(let i=0;i<3;i++){f([p1[4+i],q[i],q[i+1],p1[5+i]]);f([q[i],p2[6+i],p2[7+i],q[i+1]])}
  // thumb: six sides from the window left open on the front of the palm, full at its root
  const sec=(l,w,t,W)=>g.ring([[-w,-.55*t],[0,-1.12*t],[w,-.55*t],[w,.55*t],[0,1.08*t],[-w,.55*t]].map(([a,b])=>h.at(...tp(l,a,b))),W),L=(h.style.len-1)*.5,
   rows=[[p1[7],m7,p2[9],p2[0],d[0],p1[0]],sec(.44,.108*ff,.108*ff,{[Th]:.5,[Te]:.5}),sec(.69+L*.6,.098*ff*(1+ft)/2,.088*ff*(1+ft)/2,Te),sec(.83+L,.070*ff*(1+fr)/2,.060*ff*(1+fr)/2,Te)],tip=g.add(h.at(...tp(.88+L-.006*fine,0,-.012)),Te);
  for(let r=0;r<3;r++)for(let c=0;c<6;c++){const d=(c+1)%6;f([rows[r][c],rows[r][d],rows[r+1][d],rows[r+1][c]],{r})}for(const c of[0,2,4])f([tip,rows[3][c],rows[3][c+1],rows[3][(c+2)%6]])}
 // knuckles: every finger has its own bone standing out on the back and a pad on the palm; the skin sinks between two of them
 const kb=[],kp=[];for(let i=0;i<4;i++){const w=i<NF?[i]:[];kb.push(between(k[i],k[i+1],.5,kw(w,.5),w.length?-.068:-.01,w.length?-.012:0));kp.push(between(k[9-i],k[8-i],.5,kw(w,.62),w.length?.018:0,w.length?.018:0))}
 const v1=between(p2[1],k[1],.62,0,.030),v3=between(p2[3],k[3],.62,0,.030),u1=between(p2[8],k[8],.55),u3=between(p2[6],k[6],.55);
 for(const i of[v1,v3,u1,u3,p2[1],p2[3],p2[6],p2[8],k[1],k[2],k[3],k[6],k[7],k[8]])ink[i]=.3;
 for(const[a,ka,m,kb_,b,q,first]of[[p2[0],k[0],kb[0],k[1],p2[1],v1,1],[p2[1],k[1],kb[1],k[2],p2[2],v1,0],[p2[2],k[2],kb[2],k[3],p2[3],v3,1],[p2[3],k[3],kb[3],k[4],p2[4],v3,0],[p2[5],k[5],kp[3],k[6],p2[6],u3,1],[p2[6],k[6],kp[2],k[7],p2[7],u3,0],[p2[7],k[7],kp[1],k[8],p2[8],u1,1],[p2[8],k[8],kp[0],k[9],p2[9],u1,0]])
  if(first){f([a,ka,m,b]);f([b,m,kb_,q])}else{f([a,q,ka,m]);f([a,m,kb_,b])}
 f([p2[4],k[4],k[5],p2[5]]);f([p2[9],k[9],k[0],p2[0]]);
 // fingers: six sides, two folds and a round tip. They leave the hand touching and thin at once, so that air shows between them
 if(NF==3){f([k[6],kp[3],kb[3],k[3]]);f([kp[3],k[5],k[4],kb[3]])}
 for(let i=0;i<NF;i++){const F=FINGERS[i]+s,Fe=FINGERS[i]+'Tip'+s,Fd=FINGERS[i]+'End'+s,L=LEN[i],v=h.cell(i),q=(i==3?.88:i==1?1.02:1)*ff,pt=(l,a,c)=>h.at(KNUCKLE[i]+L*l,a,v*(1-.03*l)+c/h.fan(KNUCKLE[i]+L*l)),
   // points run dorsal-front, back, dorsal-rear, palm-rear, pad, palm-front, like the window
   sec=(l,w,t,u,W,B=W)=>[[-.55*t,w],[-1.1*t,0],[-.55*t,-w],[.55*t,-w],[1.06*t,0],[.55*t,w]].map(([a,c],j)=>g.add(pt(l,a+u,c),j<3?B:W)),/* the back of a joint stays with the bone before it, so a closed finger shows a full knuckle */
   rows=[[k[i],kb[i],k[i+1],k[8-i],kp[i],k[9-i]],sec(FOLD[0],.090*q,.094*q,0,{[F]:.5,[Fe]:.5},{[F]:.82,[Fe]:.18}),sec(FOLD[1],.082*q*(1+ft)/2,.082*q*(1+ft)/2,.004,{[Fe]:.5,[Fd]:.5},{[Fe]:.75,[Fd]:.25}),sec(.945,.063*q*(1+fr)/2,.066*q*(1+fr)/2,.008,Fd)],tip=g.add(pt(.99-.007*fine,.012,0),Fd);
  for(let r=0;r<3;r++)for(let c=0;c<6;c++){const d=(c+1)%6;f([rows[r][c],rows[r+1][c],rows[r+1][d],rows[r][d]],{r})}for(const c of[0,2,4])f([tip,rows[3][(c+2)%6],rows[3][c+1],rows[3][c]])}
 // drawing: the back of the hand and the palm have a sheet each, 100 units per hand width; sides unfold from the nearer one
 for(let i=n0;i<g.F.length;i++){const F=g.F[i],P=F.f.map(q=>h.inv(g.px[q])),A=P[2].map((v,k)=>v-P[0][k]),B=P[3].map((v,k)=>v-P[1][k]),n=nrm([A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0]]),u=P.reduce((a,p)=>a+p[1]/4,0),
  // which way is out: compare with the corners, because one hand mirrors the other
  sg=s=='L'?-1:1,back=n[1]*sg<-.3||(Math.abs(n[1])<=.3&&u<.02);F.chart='mano'+s+(back?'_d':'_p');F.uv=P.map(p=>[p[2]*100+(Math.abs(n[1])<.5?p[1]*30:0),p[0]*100])}}
// a skin between the fingers: thin sheets from the knuckles to the middle joints, hollow at the edge; they bend with both neighbours
export function webs(g,h,s,m,ch){const sheet=(A,B,wa,wb)=>{const n=4,R=[];for(let r=0;r<n;r++){const u=r/(n-1),a=A(u),b=B(u),c=mix(A(u*.74),B(u*.74),.5),t=h.W*.016,up=nrm([m*1,0,0]);
   R.push([g.add(a,wa(u)),g.add(c.map((v,i)=>v+up[i]*t),half(wa(u*.74),wb(u*.74))),g.add(b,wb(u)),g.add(c.map((v,i)=>v-up[i]*t),half(wa(u*.74),wb(u*.74)))])}
  g.loft(R,ch,{flip:m<0});g.cap(R[0],ch,m<0);g.cap([...R.at(-1)],ch,m>0)},mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t)),half=(a,b)=>{const o={};for(const w of[a,b])for(const k in w)o[k]=(o[k]||0)+w[k]/2;return o};
 const F=(i,c,top)=>u=>h.at(KNUCKLE[i]-.05+(LEN[i]*top+.05)*u,.004,h.cell(i)+c),W=(i,top)=>u=>{const l=u*top,k=Math.max(0,Math.min(1,(l-.30)/.4));return u<.05?{['Hand'+s]:.5,[FINGERS[i]+s]:.5}:k?{[FINGERS[i]+s]:1-k,[FINGERS[i]+'Tip'+s]:k*(l>.6?1-(l-.6)*2:1),...(l>.6&&{[FINGERS[i]+'End'+s]:k*(l-.6)*2})}:{[FINGERS[i]+s]:1}};
 for(let i=0;i<3;i++)sheet(F(i,-.05,.82),F(i+1,.05,i==2?.88:.82),W(i,.82),W(i+1,.82));
 // and a smaller one from the thumb to the first finger
 sheet(u=>h.at(...tp(.10+.42*u,.05,0)),u=>h.at(.42+.55*u,.02,h.cell(0)+.03),u=>u>.8?{['Thumb'+s]:.6,['ThumbTip'+s]:.4}:{['Thumb'+s]:1},u=>u<.5?{['Hand'+s]:1}:{['Hand'+s]:.4,['Index'+s]:.6})}
// what is painted on it. o: skin tones {c,p,d,h,nail}, glove {color,line}, wrap {color,line}, robot {color,line}
export function paintHand(x,k,o,T){const{fill,poly,line}=T,v=i=>.405*(1-(i+.5)/2)*100,J=(i,l)=>(KNUCKLE[i]+LEN[i]*l)*100,back=k=='d',th=l=>[27+T0[1]*l*100,24+T0[0]*l*100];
 if(o.glove){const{color,line:ln}=o.glove;fill(x,color);if(back)for(const i of[0,1,2,3])line(x,[[v(i)*.9,38],[v(i),J(i,0)-2]],ln,2.2);else line(x,[[34,30],[8,44],[2,70]],ln,2);for(const i of[0,1,2,3])line(x,[[v(i)-8,J(i,.5)],[v(i)+8,J(i,.5)]],ln,1.8);return}
 if(o.robot){const{color,line:ln}=o.robot;fill(x,color);for(const i of[0,1,2,3]){line(x,[[v(i)-9,J(i,.02)],[v(i)+9,J(i,.02)]],T.ink,2.4);line(x,[[v(i)-9,J(i,.5)],[v(i)+9,J(i,.5)]],T.ink,2.4);line(x,[[v(i),J(i,.10)],[v(i),J(i,.42)]],ln,3)}line(x,[[-40,30],[40,22]],T.ink,2.4);if(back)poly(x,[[-20,36],[20,34],[18,60],[-16,60]],ln);return}
 if(o.talon){const v3=[.71,.13,-.45].map(q=>q*40.5);fill(x,o.c);for(let l=8;l<64;l+=11)for(let a=-40;a<50;a+=13)line(x,[[a+(l%2)*6,l],[a+5+(l%2)*6,l+4],[a+10+(l%2)*6,l]],o.d,1.6);if(back)for(let i=0;i<3;i++)for(let l=0;l<9;l++)line(x,[[v3[i]-8,J(i,l*.11)],[v3[i]+8,J(i,l*.11)]],o.d,1.7);else for(let i=0;i<3;i++)for(const l of[.12,.34,.56])poly(x,[[v3[i]-6,J(i,l)],[v3[i],J(i,l-.05)],[v3[i]+6,J(i,l)],[v3[i],J(i,l+.12)]],o.d);return}
 fill(x,back||o.plain?o.c:o.p);
 if(back){for(const i of[0,1,2,3]){const e=o.fine?.55:1;if(!o.plain)poly(x,[[v(i)-7*e,J(i,-.04)],[v(i),J(i,-.04-.10*e)],[v(i)+7*e,J(i,-.04)],[v(i),J(i,-.04+.11*e)]],o.p);if(!o.fine)line(x,[[v(i)-4,J(i,.49)],[v(i)+4,J(i,.49)]],o.d,1.3);const q=i==3?.86:1,a=J(i,.74),b=J(i,.95);if(o.fine)poly(x,[[v(i)-3.9*q,a+2],[v(i)-2.4*q,a-1],[v(i)+2.4*q,a-1],[v(i)+3.9*q,a+2],[v(i)+3.4*q,b],[v(i)+1.2*q,b+4],[v(i)-1.2*q,b+4],[v(i)-3.4*q,b]],o.nail);else poly(x,[[v(i)-4.6*q,a+2],[v(i)-3*q,a],[v(i)+3*q,a],[v(i)+4.6*q,a+2],[v(i)+4*q,b],[v(i)-4*q,b]],o.nail)}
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
 puno:sh([1.66,2.24],[1.70,2.26],[1.72,2.26],[1.72,2.24],-.02,[.66,.14,.66],[.38,-.86,.30]),
 suelto:sh([.85,1.10],[.92,1.12],[.98,1.14],[1.04,1.12],0,[.70,.34,.62],[.66,-.20,.62]),
 agarre:sh([1.12,1.52],[1.18,1.52],[1.24,1.52],[1.30,1.50],0,[.50,.42,.80],[.52,-.30,.70]),
 senalar:sh([.02,.04],[1.68,2.24],[1.72,2.24],[1.72,2.22],0,[.66,.10,.67],[.38,-.86,.30]),
 paz:sh([.0,.04],[.0,.04],[1.66,2.2],[1.70,2.2],.42,[.62,.10,.80],[.40,-.75,.50]),
 pulgar:sh([1.66,2.22],[1.70,2.22],[1.72,2.22],[1.72,2.2],0,[.12,1,.05],[.0,1,-.06]),
 cadera:sh([.30,.30],[.32,.34],[.36,.36],[.40,.38],.08,[.72,.66,.20],[.84,.50,.24]),
 pensar:sh([.30,.34],[1.02,1.40],[1.20,1.50],[1.30,1.50],0,[.60,.66,.44],[.86,.40,.30])};
