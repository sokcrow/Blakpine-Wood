// hair.js — separate tapering strands. Loose hair fans out of one crown point; tied hair is combed from the hairline into its tie.
// A strand is a closed 4-sided blade: two edges resting on the skull, a raised ridge, a buried back.
import {peinar,NUEVOS,ALTOS} from './peinado.js';
import {Shape,lerpP,real} from './kit.js';
import {smooth,lerp,table,clamp,norm,sub,add,mul,cross,rng} from './mesh.js';
export const HAIR={fringe:['centro','lado','recto','cubre','abierto','cortina','barrido','ralo','mini','puntas','rizos','atras','ninguno'],back:['corto','pixie','hongo','bob','bob_redondo','bob_ondulado','melena','lobo','largo','melenon','cascada','puntas','rizado','vellon','oleada','vellon_largo','degradado','recogido','rapado','calvo'],sides:['ninguna','cortas','mejilla','bucles','tras_oreja','largas','una'],tied:['nada','coletas_bajas','coletas_altas','cola_baja','cola_lado','cola_alta','media_cola','chongo','dos_chongos','chongo_trenza','trenza','trenza_lateral','trenzas_frente','pompones',...NUEVOS],locks:['ninguno','frente','uno','fleco','rayos','franjas','zorrillo']};
// ---- the scalp: point of the bare head at column c and height y; `lim` is the lowest height that still follows the face
const colAt=(row,c)=>{c=((c%12)+12)%12;const i=Math.floor(c);return lerpP(row[i],row[(i+1)%12],c-i)};
export const scalp=(HD,c,y,lim)=>{const a=Math.abs((((c+6)%12)+12)%12-6),yc=Math.min(y,lim??(a<2.4?206:204)),r0=colAt(HD[0],c);if(yc<=r0[1]){const t=clamp((yc-44)/(r0[1]-44));return[r0[0]*Math.sqrt(t),yc,r0[2]*Math.sqrt(t)]}
 let i=0;while(i<(lim?5:3)&&colAt(HD[i+1],c)[1]<yc)i++;const u=colAt(HD[i],c),v=colAt(HD[i+1],c);return lerpP(u,v,clamp((yc-u[1])/(v[1]-u[1])))};
// where hair grows: forehead, temple, sideburn in front of the ear, over the ear, nape. [column, height]
export const LINE=[[0,101],[.5,99],[1,102],[1.5,111],[1.9,119],[2.2,137],[2.42,164],[2.52,206],[2.68,214],[2.84,196],[2.95,172],[3.5,170],[3.9,186],[4.1,236],[4.6,254],[5.3,262],[6,266]];
// outline of the painted roots, in sheet pixels, for the front (0-3) or the back (3-6) of the head
// hair is modelled on a head of size 1 and then grows or shrinks with the real one
export const unit=B=>{const k=B.spec.head;return B.head.map(r=>r.map(([x,y,z])=>[x/k,291-(291-y)/k,(z-(1-k)*10)/k]))};
export const roots=(B,k)=>{const HD=unit(B),P=[],J=(c,i)=>(i%2?1:-1)*(c<2?4.5:c<2.9?2.5:4);for(let c=k=='f'?0:3,i=0;c<=(k=='f'?3.001:6.001);c+=k=='f'?.13:.16,i++)P.push([Math.abs(scalp(HD,c,table(LINE,c),262)[0]),table(LINE,c)+J(c,i)]);return P.map(([x,y])=>{const q=B.hp([x,y,0]);return[q[0],q[1]]})};
// the same line seen from the side, front to back: [-depth, height]
export const sideRoots=B=>{const HD=unit(B),P=[],J=(c,i)=>(i%2?1:-1)*(c<2?4.5:c<2.9?2.5:4);for(const[a,b,d]of[[0,3.001,.13],[3,6.001,.16]])for(let c=a,i=0;c<=b;c+=d,i++){const p=scalp(HD,c,table(LINE,c),262),q=B.hp([p[0],table(LINE,c)+J(c,i),p[2]]);P.push([-q[2],q[1]])}return P};
// ---- dye. Every lock knows where it grows, in which layer it lies and to which side it falls, so three things can be mixed on any hairdo:
// splitColor (each half of the head its own colour), locks + streakColor (only some locks painted) and innerColor (the layer underneath)
// S: {f0,f1 faces, x,y,z middle, w width, g lock it belongs to, zone, under, half}
function dye(g,h,S,shell){const inner=h.innerColor,split=h.splitColor,kind=h.locks||'ninguno',mid=F=>{const n=F.f.length;return[0,1,2].map(k=>F.f.reduce((s,i)=>s+g.px[i][k],0)/n)},fade=/degradado|rapado/.test(h.back);
 const G=new Map();for(const s of S){const q=G.get(s.g)||{g:s.g,x:0,y:0,z:0,n:0,zone:s.zone,under:s.under};for(const k of'xyz')q[k]+=s[k]*s.w;q.n+=s.w;G.set(s.g,q)}const L=[...G.values()].map(q=>({...q,x:q.x/q.n,y:q.y/q.n,z:q.z/q.n})),on=new Set(),add=l=>l.forEach(q=>on.add(q.g)),
  top=L.filter(q=>!q.under&&q.zone!='tied'),front=L.filter(q=>/fringe|sides/.test(q.zone)&&q.z>0),face=front.length?front:top.filter(q=>q.z>-10),near=(l,x)=>l.slice().sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x));
 // the pair that frames the face
 if(kind=='frente')for(const m of[1,-1]){const c=face.filter(q=>q.x*m>24).sort((a,b)=>b.z-a.z);add(c.filter(q=>q.zone=='sides').slice(0,1));add(c.filter(q=>q.zone!='sides').slice(0,h.fringe=='cortina'?2:1))}
 if(kind=='uno')add(near(front.filter(q=>q.zone=='fringe').length?front.filter(q=>q.zone=='fringe'):face,34).slice(0,1));
 if(kind=='fleco'){const f=L.filter(q=>q.zone=='fringe');add(f.length?f:face)}
 if(kind=='rayos')add(L.filter(q=>!q.under&&((Math.sin(q.g*12.9898+(h.seed||1))*43758.5)%1+1)%1<.34));
 // thick stripes: every other lock as they lie around the head
 if(kind=='franjas')add(L.filter(q=>!q.under).sort((a,b)=>Math.atan2(a.x,a.z+20)-Math.atan2(b.x,b.z+20)).filter((_,i)=>i%2));
 // a stripe from the forehead to the nape
 if(kind=='zorrillo'){add(L.filter(q=>!q.under&&Math.abs(q.x)<15&&!(h.fringe=='atras'&&q.zone=='fringe')));const n=near(front.length?front:top,0);if(n.length)add(Math.abs(n[0].x)<15?n.slice(0,1):n.slice(0,2))}
 for(const s of S)for(let j=s.f0;j<s.f1;j++){const F=g.F[j],i=F.tag?.i;if(F.chart=='mecha')continue;if(on.has(s.g)){F.chart='mecha';continue}
  const y=mid(F)[1];if(inner&&(s.zone=='tied'?s.under:fade?y>(s.zone=='back'?104:124)&&mid(F)[2]<46:y>(s.under?150+s.g*37%26:176)&&(s.under||i>=2&&/back|sides/.test(s.zone)))){F.chart='mechon_i';continue}
  if(split&&(s.half??(Math.abs(s.x)<Math.max(9,s.w*.55)?mid(F)[0]:s.x))>0)F.chart='mechon_2'}
 for(let j=shell[0];j<shell[1];j++){const F=g.F[j],m=mid(F);if(!/^pelo_[fbs]$/.test(F.chart))continue;const v=F.chart.slice(4);if(inner&&m[1]>(fade?112:182)&&(fade?Math.abs(m[0])>58||m[2]<-20:m[2]<34))F.chart='pelo_i'+v;else if(split&&m[0]>0)F.chart='pelo_2'+v}}
// locks that rest on the shoulders stay with them when the head turns (character.js, softHair)
export const RESTS=Symbol('rests');
export function buildHair(B,h){if(h.back=='calvo')return null;const g=new Shape('Cabello',{mat:'pelo',layer:9,sides:true}),W='Head',HD=unit(B),vol=h.volume??1,R=rng((h.seed||1)*7919),len=h.length??.5,wave=h.wave??.35,flare=h.flare??.4,jit=a=>(R()-.5)*2*a;
 const at=colAt;
 // point on the skull at column c (0 = nose, 3 = left ear, 6 = nape), height y, pushed out by e
 const surf=(c,y,e=0,lim)=>{const p=scalp(HD,c,y,lim),yc=p[1],up=clamp((95-yc)/50),n=norm([p[0],0,p[2]+8]);e*=vol;return[p[0]+n[0]*e*(1-up*.45),y-up*e*.55,p[2]+n[2]*e*(1-up*.45)]};
 // hair passing over the ear has to clear it
 const win=(v,a,b,c,d)=>clamp((v-a)/(b-a))*clamp((d-v)/(d-c)),earE=(c,y)=>{const a=Math.abs((((c+6)%12)+12)%12-6);return 27*win(a,2.85,3.15,3.8,4.15)*win(y,160,182,230,252)};
 const outN=(p,y)=>norm([p[0],-clamp((120-y)/76)*90,p[2]+8]);
 // smooth curve through control points {p,n,w}
 const spline=(C,n)=>Array.from({length:n+1},(_,k)=>{const u=k/n*(C.length-1),i=Math.min(C.length-2,Math.floor(u)),t=u-i,q=j=>C[clamp(j,0,C.length-1)],f=(a,b,c,d)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t),v=(k,m)=>f(q(i-1)[k][m],q(i)[k][m],q(i+1)[k][m],q(i+2)[k][m]);
  return{p:[0,1,2].map(m=>v('p',m)),n:norm([0,1,2].map(m=>v('n',m))),w:Math.max(.3,lerp(q(i).w,q(i+1).w,t))}});
 // every strand reads its own lane of a painted strip: outer faces carry shine and fine lines, inner faces are the dark underside
 let lane=0,zone='back',lock=0,layer=0;const recs=[],shell=[0,0];const TIP=q=>q.w<1.5?.04:null;
 const strand=(pts,o={})=>g.solid(()=>{const K=pts.length-1;pts.forEach((q,k)=>{const t=k/K,v=TIP(q)??(o.free?table([[0,.3],[.5,.5],[.85,.55],[1,.3]],t):table([[0,.08],[.35,.16],[.7,.42],[.9,.5],[1,.3]],t))*(o.ink??1);for(let i=0;i<4;i++)(g.inkW??=[])[g.P.length+k*4+i]=v});const rows=pts.map((q,k)=>{const d=norm(sub(pts[Math.min(pts.length-1,k+1)].p,pts[Math.max(0,k-1)].p)),s=norm(cross(d,q.n)),n=cross(s,d),w=q.w,sag=o.free?0:w*w/170,P=(a,b)=>add(q.p,add(mul(s,a),mul(n,b))),r=o.roll||0;
   return g.ring([P(-w,-sag+(r<0?2:-1)),P(w*r,w*(o.ridge??.36)),P(w,-sag+(r>0?2:-1)),P(-w*r*.5,-w*(o.depth??.26)-1)],o.wt||W)});
  const f0=g.F.length;g.loft(rows,'pelo');/* a lock that lies on others has no underside until near its tip */if(o.thin)g.F=g.F.filter((F,j)=>j<f0||!(F.tag?.i>1&&F.tag.r<K*o.thin));g.cap(rows[0],'pelo');g.cap(rows.at(-1),'pelo',true);let len0=0;const D=pts.map((q,k)=>{if(k)len0+=Math.hypot(...sub(q.p,pts[k-1].p));return clamp((q.d??(o.d0!=null?o.d0+len0:q.p[1]+19))/1000,.001,.999)}),a=(lane++%4)*.2;
  for(let j=f0;j<g.F.length;j++){const F=g.F[j],{r,i}=F.tag||{};F.chart=o.streak?'mecha':'mechon';F.uv=i<2?[[a+i*.1+.004,D[r]],[a+i*.1+.004,D[r+1]],[a+i*.1+.096,D[r+1]],[a+i*.1+.096,D[r]]]:F.f.map((_,q)=>[q<2?.88:.94,D[r??0]])}
  let x=0,y=0,z=0,n=0,wm=0;for(const q of pts){x+=q.p[0]*q.w;y+=q.p[1]*q.w;z+=q.p[2]*q.w;n+=q.w;wm=Math.max(wm,q.w)}recs.push({f0,f1:g.F.length,x:x/n,y:y/n,z:z/n,w:wm,g:o.lock??++lock,zone:o.zone||zone,under:!!(o.under??(zone=='back'&&layer==1&&!fade)),half:o.half})});
 const TR=B.D.torso,zF=TR[1][2]+TR[1][4]+14,zB=Math.min(TR[0][3],TR[1][3],TR[2][3])-14;const both=f=>{f(1);f(-1)},shaved=h.back=='rapado',fade=h.back=='degradado',E=shaved?3:12;
 const lowTie=!h.estado&&/cola_baja|cola_lado|^trenza(_|$)/.test(h.tied)&&/corto|recogido/.test(h.back),up=h.estado?h.estado=='peinado'&&ALTOS.test(h.tied):/chongo|_alta|pompones/.test(h.tied)||h.back=='recogido'||lowTie;
 // ---- skull shell, the ground every strand lies on
 // its rim lies on the skin along the hairline and it swells to full height a finger above, so hair grows out of the head
 const long=/melena|largo|oleada|melenon|cascada|bob|lobo/.test(h.back)&&!up,yb=[98,100,120,166,long?256:240,long?276:258,long?282:262],E0=fade?4:E;
 const cols=[...Array(12).keys()],yy=i=>yb[i>6?12-i:i],ring=f=>g.ring(cols.map(f),W),k0=g.P.length;
 const top=c=>Math.min(at(HD[0],c)[1],yy(c)-26),rows=[0,.3,.55,.78,.93,1].map((t,i)=>ring(c=>surf(c,lerp(top(c),yy(c),t),i==5?.8:E0*[1,1,.95,.8,.5][i],290)));
 g.cap12(rows[0],[surf(0,50,E0+2),[38*vol,44-E0*.6,-8],surf(6,54,E0+2),[-38*vol,44-E0*.6,-8]],W,'pelo');g.loft(rows,'pelo');g.hem(5);for(let i=k0;i<g.P.length;i++)(g.inkW??=[])[i]=shaved||fade?.45:.12;
 shell[1]=g.F.length;const fit=()=>{if(h.splitColor||h.innerColor||(h.locks&&h.locks!='ninguno'))dye(g,h,recs,shell);const k=B.spec.head;if(k!=1)g.px.forEach((p,i)=>{const q=B.hp(p),u=clamp((p[1]-291)/110);g.px[i]=lerpP(q,p,u);g.P[i]=real(g.px[i])});return g};if(shaved)return fit();
 const hang=p=>{const k=clamp((p[1]-240)/200);return k<=0?W:{Head:1-k,Chest:k}};
 // ---- strand from the crown: starts at column c0, ends at column c1 and height y1
 const FULL=[[0,.1],[.16,.5],[.42,1],[.66,1.02],[.84,.66],[1,.005]],VEIL=[[0,.1],[.16,.5],[.42,1],[.78,1.04],[.92,.86],[1,.30]],CUT=[[0,.1],[.16,.5],[.42,1],[.8,1.02],[1,.86]];
 const fan=(c0,c1,y1,w,o={})=>{const D=80+y1-61,n=o.n||clamp(Math.round(D/36),5,12),P=[],hook=o.hook??0,own=o.lock??++lock;y1+=jit(o.jit??5);
  for(let k=0;k<=n;k++){const t=k/n,d=Math.max(5,t*D),y=d<80?44+17*(d/80)**2:lerp(61,y1,(d-80)/(D-80)),low=clamp((y-215)/220),
    c=lerp(c0,c1,Math.pow(t,o.pow||1.5))+(o.sway||0)*Math.sin(t*Math.PI*2.1+(o.ph||0))*t+hook*clamp((t-.6)/.4)**2,
    e=Math.max(earE(c,y)*(o.ear??1),lerp(E+(o.e??5),o.rest??(E+(o.e??5))*.7,t*t)+(o.ep?table(o.ep,t):0)+(o.bulge??8)*Math.sin(Math.PI*Math.pow(t,.8)))+(o.flick||0)*Math.pow(t,o.fp||3)+low*(5+wave*22)*(o.ripple??1)*Math.sin(t*Math.PI*3.2+(o.ph||0)),p=surf(c,y,e,o.lim);
   if(o.gather&&y>205){const u=clamp((y-205)/90)*o.gather;p[0]*=1-u;p[2]*=1-u*.7}
   // below the shoulders hair goes in front of the body or behind it, never through the arms
   if(y>270&&!o.free){const k=clamp((y-270)/70),fr=Math.abs(((c0+6)%12+12)%12-6)<2.85,z=fr?zF:zB;p[2]=lerp(p[2],fr?Math.max(p[2],z):Math.min(p[2],z-(o.e||0)),k);if(Math.abs(p[0])>64)p[0]=lerp(p[0],Math.sign(p[0])*(64+(Math.abs(p[0])-64)*.35),k)}
   if(o.lift)p[1]-=o.lift*clamp((t-.72)/.28)**2;P.push({p,n:outN(p,y),d:Math.max(d,y+19),w:Math.max(.3,w*table(o.cut==2?VEIL:o.cut?CUT:FULL,t))})}
  strand(P,{roll:o.roll??(c1>c0?.3:-.3),ridge:o.ridge??.28,wt:y1>300?hang:W,streak:o.streak,lock:own,under:o.under});
  // a lock ends in more than one point: a thinner sibling leaves it near the tip
  if(o.split){const s=o.split;fan(c0,c1+s*.42,y1-(y1-61)*.17,w*.62,{...o,lock:own,split:0,jit:0,e:(o.e??5)-2.5,hook:hook+s*.22,n:Math.max(5,n-1)})}};
 // ---- long loose hair: leaves the skull at the nape, spreads to its own width behind the arms and falls in waves
 const zM=zB-6,mane=(c0,xe,ye,w,o={})=>{const m=xe<0?-1:1,n=clamp(Math.round((ye-40)/(o.prof?30:34)),11,o.prof?30:20),P=[],A=(3+wave*25)*(o.amp??1),lam=o.lam||250-wave*60,ph=o.ph||0,L=o.lay||0,sm=u=>u*u*(3-2*u);
  for(let k=0;k<=n;k++){const t=k/n,D=80+ye-61,d=Math.max(5,t*D),y=d<80?44+17*(d/80)**2:d-19,q=surf(c0,Math.min(y,232),E+5+L+(16+flare*8)*Math.sin(Math.PI*clamp(d/360)**.8)),p=[q[0],y,q[2]];
   if(y>150){const f=clamp((y-200)/(ye-200)),u=sm(clamp((y-205)/110)),wv=sm(clamp((y-200)/170)),s=(y-200)/lam*2*Math.PI+ph,cu=clamp((f-.74)/.26)**2,X=o.prof?lerp(q[0],xe*table(o.prof,f),sm(clamp((y-150)/130))):lerp(q[0],xe*lerp(o.neck??.80,1,sm(clamp(f*(o.fs??1.5))))*(1-(o.tuck??.14)*clamp((f-.7)/.3)),sm(clamp((y-190)/(o.spr||120))));
    p[0]=X+(o.prof?1:m)*A*wv*Math.sin(s)+m*cu*(6+wave*(o.curl??30))*(o.r||1);p[2]=lerp(q[2],zM-L-6*wave,u)-A*.5*wv*Math.cos(s);p[1]=y-cu*cu*wave*(o.curl??30)*.73}
   if(o.inner&&y<236)continue;P.push({p,n:o.inner?norm([-p[0]*.3,0,90]):y>220?norm([p[0]*.45,0,-90]):outN(p,y),d,w:Math.max(.3,w*clamp(.12+d/105)*table([[0,1],[.3,1],[.62,1.1],[.84,.85],[.94,.42],[1,.005]],t))})}
  strand(P,{roll:.28*m*(o.r||1),ridge:.3,wt:hang,ink:.45,under:o.inner?true:h.back=='largo'&&!L})};
 // ---- long hair that follows the head: a = 0 falls from the middle of the nape, 1 from over the ear. Down to the ears it lies on the skull; then it draws
 // near the neck in one line and rests on shoulders and back. Every lock keeps the depth of the body at its own place, so from above the whole is a U
 const RT=B.rows.torso,AB=Math.min(B.D.arm[0][5],B.D.arm[1][5],-30),CX=B.D.cap[0],soon=p=>{const k=clamp((p[1]-226)/96);return k<=0?W:{Head:1-k,Chest:k,[RESTS]:1}},backAt=(x,y)=>{x=Math.abs(x);const at=r=>{for(let c=6;c>3;c--){const p=r[c],q=r[c-1];if(x<=q[0])return lerp(p[2],q[2],clamp((x-p[0])/Math.max(1,q[0]-p[0])))}return r[3][2]};let i=0;while(i<5&&TR[i+1][0]<y)i++;const t=clamp((y-TR[i][0])/(TR[i+1][0]-TR[i][0]));return Math.min(lerp(at(RT[i]),at(RT[i+1]),t),/* and the shoulder, wherever it stands out behind */lerp(-24,AB,smooth(CX*.45,CX*.8,x)*smooth(306,338,y)))},
  drape=(a,ye,w,o={})=>{const m=a<0?-1:1,b=Math.abs(a),longEar=!/^humana$/.test(B.spec.ear||'humana'),/* a long ear stays in sight: the locks go down behind it */c0=6-m*b*(longEar?2.15:2.72),L=o.lay||0,n=clamp(Math.round((ye-(o.from||40))/42),8,15),P=[],A=(4+wave*31)*(o.amp??1),lam=o.lam||250-wave*60,curl=o.curl??6+wave*30,ph=o.ph||0,sm=u=>u*u*(3-2*u),D=80+ye-61,d0=o.from?o.from+19:5,X=(o.X||84+flare*66)*Math.sin(b*1.42);let deep=0;
   for(let k=0;k<=n;k++){const t=k/n,d=lerp(d0,D,t),y=d<80?44+17*(d/80)**2:d-19,f=clamp((y-200)/(ye-200)),e=E+5+L+(8+flare*7)*Math.sin(Math.PI*clamp(d/330)**.8),cu_=c0-m*b*(longEar?1.15:.62)*(1-sm(clamp((y-70)/(longEar?95:140)))),q=surf(cu_,Math.min(y,214),Math.max(e,earE(cu_,Math.min(y,214))*.8+L*.5+3));let p=[q[0],y,q[2]];
    if(y>190){const u=sm(clamp((y-196-30*b)/(150-34*b))),nk=Math.exp(-(((y-292)/52)**2)),x=X*m*(o.prof?table(o.prof,f):lerp(.86,1,sm(clamp((y-300)/150)))*(1-.12*clamp((f-.72)/.28))),
      /* never through what it rests on, and once pushed out it hangs from there */z0=Math.min(backAt(x+8,b<.7?Math.max(y,348):y),lerp(zB+14,-22,b*b))-(B.caped?/* flat under a cape */3+L*.35:15+(o.body||0)*Math.sin(Math.PI*clamp(f))+9*(1-b*b)+L*(1.25-.75*f));deep=y>330?Math.min(deep,z0):z0;
      p[0]=lerp(q[0],x,u)*(1-.05*nk);p[2]=lerp(q[2],y>330?deep:z0,u)+nk*(1-b)*4;
      const wv=sm(clamp((y-205)/160))*(1-.35*b*b),s=(y-200)/lam*2*Math.PI+ph,g_=b*1.42*m,cu=clamp((f-.74)/.26)**2,sw=A*wv*Math.sin(s)+m*cu*curl*(o.r||1);p[0]+=sw*Math.cos(g_*.8);p[2]+=Math.min(6,Math.abs(sw))*Math.sign(sw)*m*Math.sin(g_*.8)*.5-A*.5*wv*Math.max(-.3,Math.cos(s));p[1]=y-cu*cu*wave*22;
      /* and never into the figure as it is dressed: the wave and the width of the lock count too */if(B.rest&&y>296){const h=w*.62,z=Math.min(...[-h,0,h].flatMap(q=>[-16,2].map(v=>B.rest(p[0]+q,p[1]+v))))-(B.caped?3:5+w*.34)-L*.45;if(p[2]>z)p[2]=Math.max(z,p[2]-46*smooth(296,322,y))}}
    const g_=b*1.42*m,s0=outN(p,y),dn=sm(clamp((y-150)/130)),nn=[Math.sin(g_),0,-Math.cos(g_)];
    P.push({p,n:norm(s0.map((v,i)=>lerp(v,nn[i],dn))),d,w:Math.max(.3,w*(o.from?table([[0,.05],[.14,.62],[.3,1]],t):clamp(.12+d/105))*table([[0,1],[.3,1],[.60,1.08],[.82,.80],[.93,.42],[1,.005]],t))})}
   strand(P,{roll:.28*m*(o.r||1),ridge:.32,depth:.30,wt:soon,thin:L?.62:0,ink:.45,under:!L})};
 // ---- strand combed over the skull from (c0,y0) into a tie at (c1,y1)
 const comb=(c0,y0,c1,y1,w,o={})=>{const n=o.n||5,P=[];for(let k=0;k<=n;k++){const t=k/n,c=lerp(c0,c1,t),y=lerp(y0,y1,Math.pow(t,o.py||1))+(o.arc||0)*Math.sin(t*Math.PI),p=surf(c,y,Math.max(earE(c,y),o.point?lerp(1,E+4,clamp(t*3.2)):E+3+(o.e||0))+(o.bulge??6)*Math.sin(Math.PI*t));if(y>215){const u=clamp((y-215)/60)*.22;p[0]*=1-u;p[2]*=1-u*.8}P.push({p,n:outN(p,y),w:w*table(o.point?[[0,.12],[.14,.75],[.35,1],[.7,1],[.88,.55],[1,.01]]:[[0,.35],[.3,1],[.7,.85],[1,.36]],t),d:o.point?40+t*300:null})}strand(P,{roll:o.roll??.25,ridge:o.ridge??.4,ink:o.ink,under:y0>=200||y0>=186&&Math.abs(c0-6)<1})};
 // one tuft of wool: it leaves the scalp, swells and rolls back under itself
 const puff=(c,y,z,w,s=1)=>{const m=lane%2?1:-1,j=jit(.10);strand(spline([[0,-30,E-4],[.02*m,-27,E+15*s],[.06*m,-8,E+31*s],[.09*m,16,E+33*s],[.05*m,35,E+21*s],[-.04*m,38,E+3]].map(([a,b,e])=>[a,b,e>E+9?E+(e-E)*1.22:e]).map(([a,b,e],i)=>{const cc=c+j+a*z,q=surf(cc,y+b*(.7+s*.3),Math.min(((c%12)+12)%12,12-((c%12)+12)%12)<2.6&&y>90?Math.min(e,E+16*s):e);return{p:q,n:outN(q,y+b),w:w*[.40,.84,1.08,1.14,.94,.34][i]}}),h.back=='vellon_largo'?5:7),{free:1,ridge:.40,depth:.46,roll:m*.12,ink:1,d0:50+lane%5*24,under:y>205})};
 const low=y=>{const p=surf(6,y,E+4);const u=clamp((y-215)/60)*.22;return[0,p[1],p[2]*(1-u*.8)]};
 // ---- free bundle hanging from a tie: strands around a core, tips of different length curling away
 const tail=(b,o)=>{const L=o.len,N=o.n||6,sp=o.spread??22,out=norm([o.out[0],0,o.out[1]]),sd=[-out[2],0,out[0]],dr=o.drift||[0,0],lift=o.lift??12,w=o.w||17;
  const S0=(R()>.5?1:-1)*(9+wave*34),one=(a,l,k,ww,cu)=>{const ca=Math.cos(a)*k,sa=Math.sin(a)*k,q=(f,y,m,tw=0)=>add(b,[out[0]*(f+sa*sp*m*.7)+sd[0]*(ca*sp*m+tw)+dr[0]*y,y*l,out[2]*(f+sa*sp*m*.7)+sd[2]*(ca*sp*m+tw)+dr[1]*y]),F=o.reach??38,nn=k?norm([sd[0]*ca+out[0]*(sa+.15),-.05,sd[2]*ca+out[2]*(sa+.15)]):out,v=S0+jit(4+wave*16);
   strand(spline([{p:q(0,0,.25),n:nn,w:ww*.4},{p:add(q(F*.8,.06,.75),[0,-lift,0]),n:nn,w:ww*.85},{p:q(F*1.1,.34,1.25,v*.7),n:nn,w:ww*1.12},{p:q(F*.75,.6,1.35,-v*.6),n:nn,w:ww*1.12},{p:q(F*.85,.83,1.1,v*.1),n:nn,w:ww*.8},{p:q(F*1.0+cu*(.8+wave),1,1.05,v*.8+cu*(1+wave)*(Math.cos(a)<0?-1:1)),n:nn,w:.3}],o.rows||clamp(Math.round(l/36),6,10)),{free:1,ridge:.42,depth:.36,roll:ca>0?.25:-.25,wt:o.wt||hang,d0:30,under:k?sa<-.2:false,half:h.tied=='cola_lado'?(k?ca:null)??undefined:undefined})};
  one(0,L*.9,0,w*1.05,0);for(let i=0;i<N;i++){const a=(i+.5)/N*2*Math.PI;one(a,L*(.72+.32*R()),1,w*(.85+.25*R()),10+R()*16)}};
 const tie=(p,r,ax=[0,1,0],wt=W)=>{const u=norm(Math.abs(ax[1])>.8?[1,0,0]:cross(ax,[0,1,0])),v=cross(ax,u);g.solid(()=>{const rw=[-1,1].map(k=>g.ring(Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return add(p,add(mul(ax,k*6),add(mul(u,Math.cos(a)*r),mul(v,Math.sin(a)*r))))}),wt));g.loft(rw,'liga');g.cap(rw[0],'liga');g.cap(rw[1],'liga',true)})};
 // ---- plait: two columns of chunky lobes that lean into the middle, then a tie and a brush of points
 const plait=(C,q,steps,o={})=>{const Q=spline(C.map(([p,n])=>({p,n:norm(n),w:1})),steps*2),K=(i,a,b,f)=>{const j=clamp(i,0,Q.length-1.001),m=Math.floor(j),p=lerpP(Q[m].p,Q[m+1].p,j-m),d=norm(sub(Q[m+1].p,Q[m].p)),n=norm(lerpP(Q[m].n,Q[m+1].n,j-m)),s=norm(cross(d,n));return{p:add(add(p,mul(s,a)),mul(cross(s,d),b)),n:norm(add(cross(s,d),mul(s,f)))}},wt=o.wt||hang;
  for(let i=0;i<steps*2-1;i++){const m=i%2?1:-1,z=q*(1-.4*i/(steps*2)),L=[[-.8,.40,-.05,.36],[0,.66,.2,.78],[.9,.46,.24,.74],[1.8,-.05,-.05,.22]].map(([a,x,y,w])=>({...K(i+a,m*z*x,z*y,m*.5),w:z*w}));strand(L,{free:1,ridge:.8,depth:.85,roll:m*.2,wt,half:h.tied=='trenzas_frente'?undefined:m,under:h.tied!='trenzas_frente'&&i%4==3})}
  strand(Q.map(z=>({...z,w:q*.5})),{free:1,ridge:.7,depth:.7,wt});
  const e=Q.at(-1),a=norm(sub(e.p,Q.at(-2).p)),r=q*.42;tie(add(e.p,mul(a,2)),r,a);const s=norm(cross(a,e.n)),nn=cross(s,a);
  for(let i=0;i<5;i++){const f=i/5*2*Math.PI,k=add(mul(s,Math.cos(f)),mul(nn,Math.sin(f))),l=q*(2.1+R()*.8),pt=(t,u)=>add(e.p,add(mul(a,t*l+4),mul(k,u*q)));strand([{p:pt(0,.1),n:k,w:r*.5},{p:pt(.4,.42),n:k,w:r*.85},{p:pt(.75,.36),n:k,w:r*.6},{p:pt(1.05,.5),n:k,w:.8}],{free:1,ridge:.5,depth:.5,wt})}};
 // ---- bun: strands running pole to pole, twisted, with a rolled ring at the base
 const bun=(c,ax,r,n=8)=>{ax=norm(ax);const u=norm(cross(ax,Math.abs(ax[1])>.8?[0,0,1]:[0,1,0])),v=cross(ax,u),dir=f=>add(mul(u,Math.cos(f)),mul(v,Math.sin(f)));
  for(let i=0;i<n;i++)strand([.06,.24,.44,.64,.86].map((t,k)=>{const f=i/n*2*Math.PI+t*1.1,th=Math.PI*t,o=add(mul(ax,Math.cos(th)*.86),mul(dir(f),Math.sin(th)));return{p:add(c,mul(o,r)),n:norm(o),w:Math.sin(th)*r*Math.sin(Math.PI/n)*1.22+1}}),{ridge:.42,depth:.5,roll:.3,half:h.tied=='dos_chongos'?c[0]:Math.cos(i/n*2*Math.PI+.55)*u[0]+Math.sin(i/n*2*Math.PI+.55)*v[0]});
  const N=9,b=add(c,mul(ax,-r*.56));for(let i=0;i<N;i++){const p=[-.62,0,.62].map((k,j)=>{const f=(i+k)/N*2*Math.PI,d=dir(f);return{p:add(b,add(mul(d,r*.80),mul(ax,(k*(i%2?1:-1))*7))),n:norm(add(d,mul(ax,.4))),w:j==1?r*.24:r*.10}});strand(p,{free:1,ridge:.7,depth:.6})}};
 // ---- the same locks in four states (peinado.js): this replaces the back and the ties
 if(h.estado)peinar(g,h,{surf,earE,outN,strand,tie,backAt,rest:B.rest,front:B.front,soon,hang,E,zB,zF,lean:B.lean});
 // ---- back
 const bk=(a,o={})=>++layer&&a.forEach(([c,y,w,f,d],i)=>{if(h.fringe=='atras'&&c<4.2)return;if(c==6)return fan(6,6+jit(.15),y,w,{flick:f,ph:i,...o});fan(c*.94,c-(d||0),y,w,{flick:f,ph:i*1.3,...o});fan(12-c,12-c+(d||0),y,w,{flick:f,ph:i*1.3+.8,...o,split:-(o.split||0),hook:-(o.hook||0)})});
 if(!up&&!h.estado){const k=(len-.5)*50;
  // blunt or curled jaw-length cuts: every lock ends on one line around the head
  if(/^bob/.test(h.back)){const y=286+len*34,st=h.back.slice(4),o=st=='redondo'?{ep:[[0,0],[.5,5],[.76,17],[.92,6],[1,-10]],rest:6,split:.7,jit:5}:st=='ondulado'?{ep:[[0,0],[.4,2],[.58,15],[.74,3],[.88,18],[1,10]],rest:12,sway:.20,split:.8,jit:9,lift:12}:{cut:1,rest:12,jit:1.5};
   const C=[[2.62,-8,26],[3.3,-3,30],[4.05,0,31],[4.8,2,31],[5.45,3,30],[6,4,28]];bk(C.map(([c,d,w],i)=>[c,y+d,w,0]),{e:3,bulge:15,free:1,ripple:0,...o});bk([[2.95,-10,24],[3.68,-5,26],[4.42,-2,27],[5.14,0,27],[5.76,2,24]].map(([c,d,w])=>[c,y+d-(h.innerColor?30:st?16:0),w*(h.innerColor?1.42:1),0]),{e:h.innerColor?11:8,bulge:16,free:1,ripple:0,...o,...(st?{split:-.7}:{})})}
  // bowl: full above the ears, short under it
  if(h.back=='hongo'){const y=214+k*.5;bk([[4.2,256,24,0],[5.0,266,26,0],[5.7,270,24,0],[6,272,22,0]],{e:-6,bulge:4,rest:2,lim:290});bk([[2.55,y-6,26,0],[3.2,y-2,29,0],[3.95,y+4,30,0],[4.7,y+10,30,0],[5.4,y+14,30,0],[6,y+16,27,0]],{e:4,bulge:17,ep:[[0,0],[.5,3],[.78,14],[1,-2]],rest:8,split:.6});bk([[2.9,y-22,21,0],[3.6,y-18,24,0],[4.35,y-12,25,0],[5.05,y-6,25,0],[5.72,y-4,22,0]],{e:9,bulge:19,ep:[[0,0],[.78,12],[1,0]],rest:14,split:-.5})}
  // close crop that leaves the ear free
  if(h.back=='pixie'){bk([[4.15,250+k*.6,22,0,.05],[4.85,264+k*.6,25,0],[5.5,272+k*.6,25,0],[6,276+k*.6,23,0]],{e:-3,bulge:7,rest:2,lim:290,split:.5});bk([[3.1,166,22,0,.15],[3.75,184,25,0,.05],[4.45,208+k*.5,27,2,.1],[5.15,222+k*.5,27,2,.1],[5.8,230+k*.5,24,2]],{e:4,bulge:11,rest:9,split:-.6,ear:0});bk([[3.4,138,21,4,.2],[4.2,158,24,6,.2],[5.0,170,24,6,.2],[5.7,176,22,6]],{e:9,bulge:13,rest:15,split:.6,ear:0})}
  // sides shaved close, long only on top
  if(fade)bk([[2.75,126,23,0,.1],[3.4,128,25,0,.1],[4.15,136,26,0,.1],[4.9,150,26,0],[5.6,160,24,0]],{e:2,bulge:9+len*8,rest:7,split:.5,ear:0});
  /* it goes round head and neck like a U, from ear to ear, in three layers of locks of different width and length. Every long style falls like this;
     each one has its own length, width and wave */
  /* over: another layer covers the crown, so the locks start under it; few: without the last one */
  const fall=(y,o={})=>{const w_=o.w||1,F0=o.over?{from:o.over}:{},go=(L,e)=>L.forEach(([a,l,w,ph],i)=>{for(const m of a?[1,-1]:[1])drape(m*a,Math.max(250,y*l+jit(e.jit)),w*w_,{...o,...e,amp:e.amp*(o.amp||1),ph:ph*(o.k||1)+(m<0&&a<.6?.45:0),r:a>.6||!(i%2)?1:-.7})});
   go([[0,1,37,0],[.21,.99,37,.3],[.42,.96,36,.6],[.62,.91,34,.9],[.81,.84,31,1.2],[.98,.76,26,1.5]],{lay:0,jit:8,amp:1.15,...F0});if(o.few>1)return;
   go([[.11,.93,30,.9],[.32,.88,31,1.2],[.53,.82,30,1.5],[.73,.75,28,1.8],[.92,.66,23,2.1]],{lay:9,jit:12,amp:1.3,...F0});if(o.few)return;
   go([[.02,.80,18,1.7],[.25,.74,20,2.0],[.47,.70,19,2.3],[.68,.61,18,2.6]],{lay:17,jit:12,amp:1.4,from:128})};
  if(h.back=='largo')fall(430+len*330);
  // wolf cut: spiky short crown over a thin long nape
  if(h.back=='lobo'){const y=330+len*120;fall(y+18,{X:66+flare*22,amp:.6,curl:-6,w:.86,over:120,few:1});bk([[2.95,226,25,20,.2],[3.75,240,28,24,-.15],[4.55,252,29,24,.2],[5.35,258,28,20,-.15]],{e:7,fp:3,bulge:15,lift:10,split:.8});bk([[3.3,178,24,20,.25],[4.25,188,27,24,-.2],[5.2,196,27,24,.2],[5.85,198,22,18]],{e:12,fp:3,bulge:15,lift:12,split:-.8})}
  // a mane wider than the shoulders that ends in big curls
  // one bell from crown to tips: no pinch at the neck, neighbours wave together, light locks inside and in front
  if(h.back=='melenon'){const y=690+len*400,X=130+flare*74;fall(y,{X,prof:[[0,.74],[.14,.80],[.34,.95],[.6,1.04],[.82,1],[1,.80]],lam:215-wave*25,amp:.95,curl:34,body:9,w:1.16});
   both(m=>{fan(2.95*m,3.2*m,300,30,{bulge:17,e:4,split:m*.6});fan(2.55*m,2.62*m,440+len*170,30,{e:6,rest:7,lim:236,bulge:12,sway:.12+.20*wave,ph:m>0?.6:3.7,roll:.3*m,hook:-.12*m,split:m*.5})})}
  // long wavy fall: close to the head, widest at the elbows, locks of many lengths that end in hooked points
  if(h.back=='cascada'){const y=610+len*330,X=100+flare*66;fall(y,{X,prof:[[0,.80],[.12,.84],[.32,.95],[.6,1.02],[.82,1],[1,.90]],lam:420-wave*70,amp:1,curl:46,body:5,w:1.08});
   both(m=>{const q=c=>m>0?c:12-c;fan(q(3.0),q(3.35),300,29,{bulge:15,e:4,split:m*.6});fan(q(2.85),q(3.3),226,24,{flick:46,fp:4,e:8,lift:20,bulge:12,ear:.9})})}
  function waves(y,X,k){fall(y,{X,prof:[[0,.80],[.12,.86],[.34,.98],[.62,1.04],[.84,.98],[1,.80]],lam:206-wave*20,amp:1.05*k,curl:30,body:7,k:1.2,w:1.1,over:140,few:1});
   // in front of the shoulders: locks that swing in and out and end in a curl
   both(m=>{const q=c=>m>0?c:12-c,y1=Math.min(y*.86,470);for(const[c,x,l,w,s,o]of[[3.05,80,1,19,1,0],[2.8,62,.82,16,1,5],[3.45,100,.92,19,-1,-5]]){const ye=y1*l,P=[],n=13;
     for(let i=0;i<=n;i++){const t=i/n,Y=lerp(62,ye,t),a=surf(q(c),Math.min(Y,226),E+9+o*.6+13*Math.sin(Math.PI*clamp((Y-60)/230)),250),u=smooth(225,370,Y),v=smooth(180,280,Y),f=(Y-200)/(30-wave*4),A=(5+wave*8)*v;
      P.push({p:[lerp(a[0],m*x,u)+m*s*A*Math.sin(f)-m*s*20*smooth(.84,1,t),Y-6*smooth(.9,1,t),lerp(a[2],Math.max(zF+4,a[2]*.72)+o,u)+A*.5*Math.cos(f)],n:u<.5?outN(a,Y):norm([m*.35,0,1]),d:Y-20,w:w*table([[0,.12],[.12,.7],[.35,1],[.62,1.12],[.82,.9],[.94,.5],[1,.02]],t)})}
     strand(P,{free:1,wt:hang,roll:.28*m*s,ridge:.36,ink:.6})}})}
  // curls: short hooked locks planted all over the skull
  if(h.back=='rizado'){const s=.46+len*.55,cur=(c,y,z,w)=>{const m=lane%2?1:-1,j=jit(.12);strand(spline([[-.20,-16,E-4],[-.10,-26*s,E+20*s],[.24,-10,E+36*s],[.27,18*s,E+30*s],[.02,24*s,E+13*s],[-.14,10*s,E+16*s]].map(([a,b,e],i)=>{const cc=c+j+m*a*z,q=surf(cc,y+b,Math.min(c,12-c)<2.3&&y>60?E+(e-E)*.55:e);return{p:q,n:outN(q,y+b),w:w*[.4,.9,1.1,1,.7,.01][i]}}),5),{free:1,ridge:.5,depth:.42,roll:m*.25,ink:.6,d0:60+lane%5*22,under:y>198})};
   for(const[y,N,o]of[[52,5,0],[70,10,.5],[94,13,0],[121,16,.5],[148,16,0],[175,16,.5],[202,16,0],[229,16,.5],[252,14,0]])for(let i=0;i<N;i++){const c=(i+o)/N*12,a=Math.min(c,12-c);if(y>74&&a<(y>104?2.75:h.fringe=='ninguno'?0:2.2)||y>220&&a<3.9||y>150&&a<3.05)continue;cur(c,y+jit(5),y<60?2.4:y<80?1.4:.95,15+s*5)}}
  // wool: fat rounded tufts that puff out and roll in, piled over the skull like a cloud; the long one lets a wavy mane out from under it
  if(/^vellon/.test(h.back)){const lg=h.back=='vellon_largo';if(lg)waves(560+len*330,104+flare*62,1.05);
   for(const[y,N,o,w]of[[56,4,.5,34],[80,8,0,34],[114,10,.5,34],[150,11,0,34],[188,11,.5,34],[226,11,0,33],...(lg?[]:[[262,11,.5,29]])])for(let i=0;i<N;i++){const c=(i+o)/N*12,a=Math.min(c,12-c);if(y>84&&a<(y>120?2.75:2.35)||y>206&&a<2.95)continue;puff(c,y+jit(5),y<60?2.1:y<90?1.35:1,w*(.92+len*.16),(y>240?.70:y>210?.95:1.12)*(.8+len*.5))}}
  // big soft waves with body from the root: a full crown, a wide bell to the chest, ends that roll out
  if(h.back=='oleada'){const y=430+len*250;waves(y,98+flare*62,1.2);
   bk([[2.85,292,30,0,-.1],[3.6,300,33,0,.1],[4.45,306,34,0,-.1],[5.3,308,33,0,.1],[6,310,29,0]],{e:10,bulge:30,rest:16,sway:.16,jit:8,free:1,ripple:0,ep:[[0,0],[.35,6],[.6,-4],[.8,16],[1,4]]});
   bk([[3.1,226,30,0,.12],[3.95,234,33,0,-.12],[4.85,240,33,0,.12],[5.7,242,30,0,-.1]],{e:17,bulge:34,rest:24,sway:.15,split:-.8,jit:8,free:1,ripple:0,ep:[[0,0],[.4,5],[.64,-5],[.85,14],[1,2]]})}
  if(h.back=='corto'){bk([[3.5,238+k,27,0,.1],[4.35,264+k,31,-2],[5.2,286+k,31,-2],[6,296+k,29,0]],{gather:.26,bulge:13});bk([[3.1,216,24,8,.15],[4.0,230+k*.6,30,6,.25],[4.95,246+k*.6,31,5,.2],[5.75,256+k*.6,25,5,.1]],{e:9,bulge:14,split:-1,hook:-.12})}
  if(h.back=='melena'){const y=300+len*70;fall(y+22,{X:80+flare*30,prof:[[0,1],[.6,1],[1,.86]],amp:.55,curl:-12,body:3,w:1.05,over:110,few:2});bk([[3.3,y-52,24,8,.2],[4.15,y-40,28,10,.15],[5.0,y-34,28,8,-.15],[5.7,y-30,24,8]].map(q=>h.innerColor?[q[0],q[1],q[2]*1.25,...q.slice(3)]:q),{e:11,bulge:20,split:1,hook:.1,sway:.08*wave})}
  if(h.back=='puntas'){const f=32+len*30;bk([[3.55,240+k,24,f*.6,-.15],[4.4,264+k,26,f*.6,.15],[5.25,284+k,26,f*.5,-.1],[6,298+k,24,f*.5]],{gather:.16,fp:3,bulge:12});bk([[3.0,206,26,f*1.1,.2],[3.9,218,30,f*1.25,-.2],[4.75,230,31,f*1.2,.2],[5.6,236,28,f*1.1,-.2]],{e:8,fp:3,bulge:14,lift:16,split:1});bk([[3.4,160,25,f*1.25,.25],[4.4,170,28,f*1.35,-.2],[5.4,178,27,f*1.3,.2]],{e:13,fp:2.8,bulge:13,lift:24,split:-1})}
 }
 // ---- fringe: [start column, end column, tip height, half width, flick]
 zone='fringe';const F=h.fringe,L=h.fringeLength??.5,fy=y=>y+(L-.5)*50-(B.own?/* his eyes sit higher */B.own.eye+1:0),mirr=A=>[...A,...A.filter(q=>q[0]!=0).map(([a,b,...r])=>[-a,-b,...r])],FR={
  centro:mirr([[2.35,2.5,fy(264),17,3],[1.75,2.05,fy(236),21,6],[1.15,1.42,fy(190),21,8],[.55,.62,fy(186),20,8],[0,.08,fy(228),20,8]]),
  recto:mirr([[2.3,2.38,fy(268),19,0],[2.02,2.06,fy(204),20,1],[1.62,1.66,fy(190),22,2],[.98,1.0,fy(184),22,3],[.33,.34,fy(187),21,4]]),
  // a full blunt curtain down to the bridge of the nose: the eyes stay hidden
  cubre:mirr([[2.32,2.44,fy(268),20,0],[1.95,2.04,fy(248),22,1],[1.5,1.62,fy(240),23,2],[1.02,1.12,fy(243),23,2],[.56,.63,fy(238),22,2],[.14,.2,fy(243),21,2],[1.68,1.84,fy(236),17,3],[.76,.88,fy(232),17,3],[.30,.42,fy(233),16,3]]),
  lado:[[-1.9,-2.45,fy(270),19,2],[-1.35,-2.0,fy(258),23,4],[-.75,-1.45,fy(250),24,6],[-.1,-.85,fy(244),24,8],[.4,-.2,fy(226),21,10],[1.05,1.55,fy(178),20,9],[1.6,2.1,fy(222),21,6],[2.2,2.45,fy(262),18,3]],
  abierto:mirr([[2.1,2.5,fy(272),18,2],[1.35,2.08,fy(248),22,6],[.75,1.6,fy(214),22,9],[.22,1.02,fy(176),19,11]]),
  // parted in the middle, each half follows temple and cheek
  cortina:mirr([[2.05,2.62,fy(286),18,0],[1.45,2.46,fy(272),22,0],[.85,2.28,fy(250),23,0],[.30,2.02,fy(222),21,0]]),
  // side parting: a long sweep to one side, the short side goes back towards the ear
  barrido:[[-1.75,-2.6,fy(258),20,0],[-1.05,-2.42,fy(246),24,0],[-.35,-2.05,fy(228),25,0],[.3,-1.4,fy(206),25,0],[.85,-.55,fy(182),23,0],[1.35,2.25,fy(176),19,0],[1.75,2.75,fy(206),21,0],[2.2,2.95,fy(230),19,0]],
  ralo:[[-2.2,-2.5,fy(252),14,0],[-1.6,-1.9,fy(214),12,0],[-1.0,-1.2,fy(196),10,0],[-.45,-.35,fy(214),11,0],[.05,.2,fy(192),9,0],[.6,.8,fy(210),11,0],[1.15,1.4,fy(194),10,0],[1.7,2.0,fy(216),12,0],[2.25,2.5,fy(252),14,0]],
  mini:mirr([[2.25,2.4,fy(222),18,0],[1.62,1.68,fy(152),22,0],[.98,1.0,fy(147),22,0],[.33,.34,fy(149),21,0]]),
  puntas:[[-2.3,-2.55,fy(242),18,12],[-1.65,-2.05,fy(206),21,14],[-1.05,-1.25,fy(180),22,13],[-.5,-.35,fy(204),22,12],[.1,.38,fy(182),21,14],[.7,1.05,fy(196),22,12],[1.35,1.75,fy(180),21,14],[2.05,2.5,fy(236),19,14]],
  // soft curls that roll over the forehead
  rizos:mirr([[2.25,2.62,fy(258),22,10],[1.75,2.2,fy(222),23,12],[1.15,1.62,fy(188),24,14],[.52,.95,fy(170),24,15],[-.06,.30,fy(180),23,15]])}[F];
 const ST=clamp(Math.round(h.streaks||0),0,6);if(FR){const cut=/recto|mini|cubre/.test(F),veil=F=='cubre',soft=/cortina|barrido/.test(F),curl=F=='rizos',SO=FR.map((q,i)=>[q[0],i]).filter(q=>Math.abs(q[0])<1.8&&q[0]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]),SP=[...SO.filter((_,i)=>i%2),...SO.filter((_,i)=>i%2==0)].slice(0,ST),isS=i=>SP.includes(i);FR.forEach(([a,b,y,w,f],i)=>{const g=Math.sign(b-a)||(i%2?1:-1);fan(a,b,y,w*(cut?1.04:1.12),{flick:f,cut:cut&&Math.abs(a)<2.1&&(veil?2:1),e:veil?1+(i%3)*3:4+(i%2)*3,bulge:veil?9:cut?12:soft?10:curl?24:11,...(curl&&{sway:.16,ep:[[0,0],[.4,4],[.62,-2],[.84,10],[1,-4]]}),jit:veil?4:cut?1:4,rest:veil?2+(i%3)*2.5:4+(i%2)*3,lim:Math.abs(b)>1.7?258:226,pow:soft?1.15:1.5,streak:isS(i),roll:cut?.12*Math.sign(a):undefined,ph:i,hook:cut?0:soft?-g*.10:curl?g*.42:g*.14,split:cut||F=='ralo'?0:-g*(soft?.45:.8)})})}
 // slicked back: broad locks climb from the hairline, roll over the top and close at the back of the head
 else if(F=='atras'){const y1=at(HD[0],0)[1],rx=at(HD[0],3)[0],rf=at(HD[0],0)[2],rb=-at(HD[0],6)[2],dome=(x,z,e)=>{const r=Math.min(1,Math.hypot(x/rx,z/(z>0?rf:rb))),y=44+(y1-44)*r*r,n=norm([x,-70*(1-r)-14,z]);return[x+n[0]*e*vol,y+n[1]*e*vol,z+n[2]*e*vol]};
  for(let i=0;i<9;i++){const k=(i-4)/4,a=Math.abs(k),hi=1-.55*a*a,x=k*rx*.76,b=6-k*2.4,H0=(12+26*len)*hi,c=k*1.95,y0=table(LINE,a*1.95),w=(i%2?19:24)*(1-.12*a),lift=i%2?4:0,
    C=[surf(c,y0+3,.5),surf(c*.98,y0-16,E*.9+H0*.32),dome(x,rf*.72,E+H0*.95+lift),dome(x*.98+3,rf*.32,E+H0+lift),dome(x*.94+3,-rb*.25,E+H0*.62+lift),dome(x*.88,-rb*.76,E+9+lift),surf(b,140,E+8+lift),surf(6-k*1.9,(fade?166:198)+(i%2)*16,E*.6+lift)];
   strand(spline(C.map((p,j)=>({p,n:j<2?norm([p[0]*.4,-24,60]):j<6?norm([p[0]*(.4+a*.9),-60,p[2]*.5]):outN(p,p[1]),w:w*[.16,.8,1.06,1.1,1.08,1,.8,.01][j]})),14),{d0:22+lift*4,ridge:.24,roll:k>0?.22:-.22,streak:i<ST&&i%2})}
  if(!fade)both(m=>{const q=c=>m>0?c:12-c;for(const[c,y,c1,ye,w]of[[2.62,200,4.5,246,20],[2.46,168,4.9,226,25],[2.28,142,5.1,196,27],[2.05,122,5.2,164,28],[1.85,112,5.25,132,30],[1.6,104,5.1,102,30]])comb(q(c),y,q(c1),ye,w,{roll:-.2*m,bulge:4,n:7,point:1,arc:c>2.4?-22:-6,ridge:.2,ink:.6})})}
 else if(!up&&!fade&&!/^(rizado|vellon)/.test(h.back))both(m=>{fan(1.9*m,2.62*m,226,21,{rest:5,lim:258});fan(1.0*m,2.45*m,168,22,{rest:6,pow:1.1});fan(.35*m,2.2*m,132,20,{rest:7,pow:1})});
 // ---- side locks in front of the ears
 zone='sides';
 const sl=(m,y1,w,lim)=>{fan(1.95*m,2.38*m,y1,w*1.2,{e:7,rest:5,lim,sway:y1>300?.10+.16*wave:0,ph:m>0?0:3.1,bulge:9,roll:.3*m,hook:-.12*m,split:m*.7});fan(2.35*m,2.86*m,y1*.8+34,w*.95,{e:4,rest:8,lim:240,sway:.08,ph:m>0?3.1:0,roll:-.3*m,hook:.16*m})};
 if(h.sides=='cortas')both(m=>sl(m,250,16,262));if(h.sides=='largas')both(m=>sl(m,326+(h.sideLength??.3)*150,18,236));if(h.sides=='una'){sl(-1,346,18,236);sl(1,250,15,262)}
 const sy=((h.sideLength??.3)-.3)*50;
 // locks that wrap the cheek and point at the chin
 if(h.sides=='mejilla')both(m=>{fan(1.7*m,2.30*m,278+sy,20,{e:7,rest:3,lim:290,bulge:9,ep:[[0,0],[.6,0],[.8,7],[1,0]],hook:-.42*m,split:m*.5,free:1,ripple:0});fan(2.2*m,2.66*m,292+sy,20,{e:4,rest:4,lim:280,bulge:9,ep:[[0,0],[.6,2],[.82,9],[1,0]],hook:-.30*m,split:-m*.5,free:1,ripple:0})});
 // full tufts that swell at the jaw and roll in under it
 if(h.sides=='bucles')both(m=>[[1.85,2.25,270,20,18],[2.25,2.62,284,24,26],[2.65,2.98,276,23,24]].forEach(([a,b,y,w,z],i)=>fan(a*m,b*m,y+sy,w,{e:6+i,rest:2,lim:262,bulge:7,ep:[[0,0],[.52,0],[.70,z*.8],[.84,z],[.95,z*.4],[1,-4]],hook:-.2*m,split:(i-1||1)*m*.6,free:1,ripple:0})));
 // combed over the temple and held by the ear
 if(h.sides=='tras_oreja')both(m=>{const q=c=>m>0?c:12-c;for(const[c0,y0,c1,y1,w]of[[1.95,112,3.95,236,21],[2.3,146,4.0,252,19],[2.52,182,4.05,262,14]]){const P=[];for(let k=0;k<=9;k++){const t=k/9,y=lerp(y0,y1,t<.55?t*.42:.231+(t-.55)*1.709),c=lerp(c0,c1,Math.min(1,t*1.15)),p=surf(q(c),y,t<.12?1.5:t>.55?E*.9*(1-t)+5:E*.6+7*Math.sin(t*5));P.push({p,n:outN(p,y),d:40+t*260,w:w*table([[0,.15],[.15,.8],[.45,1],[.75,.8],[1,.01]],t)})}strand(P,{roll:-.25*m,ridge:.26,ink:.8})}});
 // ---- points that break the silhouette
 zone='back';layer=9;
 if(h.flicks)both(m=>{const q=c=>m>0?c:-c;fan(q(2.7),q(3.0),212,24,{flick:50,fp:4,e:8,lift:18,bulge:13});fan(q(3.3),q(3.65),238,25,{flick:50,fp:4,e:7,lift:16,bulge:13});fan(q(4.1),q(4.3),210,24,{flick:44,fp:4,e:10,lift:18,bulge:13})});
 // ---- tied hair
 zone='tied';const T=h.estado?'nada':h.tied;
 // crown strands falling into a tie on the back of the head
 const into=(y1,n=5)=>{const lo=y1>200,N=lo?9:n;for(let i=0;i<N;i++){const u=(i/(N-1)-.5)*2;fan(6+u*(lo?3.1:2.5),6+u*.18,y1,23,{pow:1.1,e:4+(i%2)*2,bulge:9,jit:0,cut:1,roll:u>0?.25:-.25})}
  if(n<5)return;both(m=>{const q=c=>m>0?c:12-c;if(lo){comb(q(2.35),88,q(5.3),150,28,{roll:-.25*m,e:3});comb(q(2.65),122,q(5.6),205,27,{roll:-.25*m,e:2})}comb(q(2.75),104,q(5.8),y1,21,{roll:-.25*m});comb(q(3.0),148,q(5.85),y1+3,21,{roll:-.25*m});comb(q(3.65),204,q(5.88),y1+6,20,{roll:-.25*m});comb(q(4.5),250,q(5.92),y1+8,18,{roll:-.25*m});if(y1<200)comb(q(5.5),262,q(5.97),y1+10,17,{roll:-.25*m})})};
 // centre parting, each half combed to its own side
 const halves=(c1,y1)=>both(m=>{const q=c=>m>0?c:12-c;for(const[c,y,w]of[[5.95,96,21],[5.95,140,22],[5.95,186,22],[5.95,228,20],[5.6,262,17]])comb(q(c),y,q(c1),y1+(y-160)*.12,w,{roll:.25*m});comb(q(2.7),110,q(c1-.15),y1-6,19,{roll:-.25*m});comb(q(2.95),160,q(c1-.1),y1+4,17,{roll:-.25*m});fan(q(3.2),q(c1),y1-10,22,{pow:1,cut:1,jit:0});fan(q(4.6),q(c1+.1),y1-12,22,{pow:1,cut:1,jit:0})});
 if(T=='cola_alta'||(h.back=='recogido'&&T=='nada')){into(118);const b=surf(6,118,E+12);tie(b,17,[0,0,1]);if(T=='cola_alta'){tail(add(b,[0,-4,-8]),{len:300+len*280,n:9,spread:34+flare*26,out:[0,-1],lift:34,reach:62,w:25});
   strand(spline([{p:b,n:[0,-1,0],w:6},{p:add(b,[10,-44,-34]),n:[0,-1,-.4],w:11},{p:add(b,[30,-46,-92]),n:[0,-1,-.6],w:11},{p:add(b,[46,6,-128]),n:[0,-.4,-1],w:8},{p:add(b,[66,22,-138]),n:[0,-1,-.3],w:.8}],7),{free:1,ridge:.5,depth:.4})}
  else bun(add(b,[0,4,-14]),[0,-.1,-1],26,6)}
 // half up: only the crown is gathered, the rest stays loose
 if(T=='media_cola'){into(120,4);both(m=>{const q=c=>m>0?c:12-c;comb(q(2.7),112,q(5.8),120,20,{roll:-.25*m,e:9});comb(q(2.8),146,q(5.85),124,19,{roll:-.25*m,e:9})});const b=surf(6,120,E+20);tie(b,14,[0,0,1]);tail(add(b,[0,-2,-6]),{len:190+len*150,n:6,spread:22+flare*14,out:[0,-1],lift:20,reach:34,w:19})}
 if(T=='cola_lado'){if(lowTie)into(250);const b=surf(4.75,262,E-2);tie(b,14,norm([.7,.5,-.5]));tail(b,{len:170+len*200,n:6,spread:24+flare*18,out:[.75,-.66],reach:36,lift:8,drift:[.02,.10],w:21})}
 if(T=='coletas_altas'){halves(4,112);both(m=>{const b=surf(m>0?4:8,112,E+12),o=norm([b[0],0,b[2]]);tie(b,16,o);tail(add(b,mul(o,6)),{len:290+len*260,n:7,spread:25+flare*18,out:[o[0],o[2]],lift:28,reach:50,w:22})})}
 if(T=='dos_chongos'){halves(4,104);both(m=>{const b=surf(m>0?4:8,96,E+26),o=norm([b[0],-34,b[2]]);bun(b,o,42+len*8)})}
 if(T=='coletas_bajas')both(m=>{const b=[m*70,274,2];tie(b,12);tail(b,{len:230+len*130,n:4,spread:16,out:[m*.7,.7],reach:14,lift:-10,drift:[m*8,38],w:17});});
 if(T=='coletas_bajas'&&h.double!==false){const b=low(282);tie(b,13);tail(b,{len:210+len*130,n:4,spread:17,out:[0,-1],reach:22,lift:-6,w:18})}
 if(T=='cola_baja'||T=='trenza'||(T=='trenza_lateral'&&lowTie)){if(lowTie)into(254);const b=lowTie?low(262):low(h.back=='puntas'?288:300);if(T=='cola_baja'){tie(b,16);tail(b,{len:230+len*260,n:7,spread:24+flare*20,out:[0,-1],reach:32,lift:4,w:24})}
  if(T=='trenza'){const l=230+len*260,z=b[2];plait([[add(b,[0,-14,4]),[0,-.3,-1]],[add(b,[0,l*.2,-22]),[0,0,-1]],[add(b,[4,l*.6,-20]),[0,0,-1]],[add(b,[-2,l,-12]),[0,0,-1]]],33,6+Math.round(len*4))}}
 if(/^chongo/.test(T)){const top=T=='chongo_trenza',y=top?70:104;into(y+4);const b=surf(top?5.2:6,y,E+(top?22:26));bun(b,norm([b[0]*.6,top?-90:-30,b[2]]),44+len*10,8);
  if(top){const p=surf(3.9,104,E+16);for(const[x,l]of[[0,50],[12,38]]){g.blade([{p:add(p,[x-6,-14,0]),w:3,t:3},{p:add(p,[x,l,2]),w:3,t:3}],W,'pelo');g.blade([{p:add(p,[x,l-2,2]),w:3,t:3},{p:add(p,[x+1,l+16,2]),w:8,t:6},{p:add(p,[x+1,l+34,2]),w:1,t:1}],W,'liga')}}}
 if(T=='chongo_trenza'||T=='trenza_lateral'){const p=surf(2.65,206,E+4),X=p[0]*.74,l=120+len*90;if(T=='trenza_lateral')comb(3.6,190,2.75,226,20,{});plait([[p,[1,0,.5]],[[p[0]*.93,258,p[2]+16],[.8,0,.7]],[[X,300,76],[.35,0,1]],[[X-4,300+l*.5,98],[.1,0,1]],[[X-8,300+l,104],[0,0,1]]],22,5+Math.round(len*3))}
 // two clouds of wool low at the sides
 if(T=='pompones'){halves(3.95,206);both(m=>{const b=surf(m>0?3.9:8.1,212,E+8),o=norm([b[0],8,b[2]*.6]),r=38+len*14,c=add(b,mul(o,r*.92)),u=norm(cross(o,[0,1,0])),v=cross(o,u);tie(b,15,o);
  for(const[h0,N]of[[-.72,6],[-.18,9],[.38,8],[.86,4]])for(let i=0;i<N;i++){const a=(i+(h0>0?.5:0))/N*2*Math.PI,k=Math.sqrt(1-h0*h0),n=norm(add(mul(o,h0),add(mul(u,Math.cos(a)*k),mul(v,Math.sin(a)*k)))),t0=norm(sub([0,1,0],mul(n,n[1]))),sd=mul(cross(t0,n),i%2?1:-1),at=(d,s,e)=>add(c,add(mul(n,r*e),add(mul(t0,d*r),mul(sd,s*r))));
   strand(spline([{p:at(-.42,0,.66),n,w:r*.18},{p:at(-.30,.05,.98),n,w:r*.34},{p:at(.06,.16,1.16),n,w:r*.40},{p:at(.40,.10,1.0),n,w:r*.32},{p:at(.50,0,.72),n,w:r*.12}],5),{free:1,ridge:.5,depth:.42,roll:i%2?.22:-.22,ink:.7,half:c[0]})}})}
 // a braid at each side, from the temple over the collarbone; the rest of the hair stays loose
 if(T=='trenzas_frente')both(m=>{const q=m>0?2.75:9.25,p=surf(q,196,E+4),l=95+len*80,x=m*Math.abs(p[0])*.92;comb(m>0?3.5:8.5,176,m>0?2.85:9.15,214,20,{});plait([[p,[m,0,.5]],[[x,250,p[2]+14],[m*.8,0,.7]],[[x*.98,298,66],[m*.35,0,1]],[[x*.95,300+l*.5,92],[m*.1,0,1]],[[x*.92,300+l,100],[0,0,1]]],23,5+Math.round(len*3))});
 zone='ahoge';for(let i=0;i<(h.ahoge||0);i++){const m=i%2?-1:1;strand(spline([{p:[m*3,38,0],n:[0,0,1],w:7},{p:[m*2,14,8],n:[0,0,1],w:14},{p:[m*20,-8,16],n:[0,-.3,1],w:12},{p:[m*56,2,24],n:[0,-.4,1],w:.8}],6),{free:1,ridge:.5,depth:.4})}
 return fit()}
