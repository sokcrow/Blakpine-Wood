// pelaje.js — the coat of the felinae and the scales of the draconido below the head: torso, arms, legs, tail and feet.
// Everything follows the pattern and the colours chosen for the head. The body is drawn from the front and from behind;
// arms and legs also get a side drawing ('pelo_s'), so the pattern does not smear when seen in profile.
import {Shape} from './kit.js';import {lerp,clamp,add,mul,norm,smooth} from './mesh.js';import {poly,line,fillAll,tone,shadow,mir,INK} from './paint.js';
import {beastOf,mixc,hash,scaleAt,MANES} from './fiera.js';
const none=v=>v=='ninguno',cat=s=>s.race.type=='felinae';
export const isBeast=s=>!!beastOf(s);
// what the hands and feet are dressed in: some coats have gloves
export const pawColor=s=>{if(!cat(s)||!beastOf(s))return s.skin;const R=s.race;return R.coat=='siames'?mixc(s.skin,R.stripeColor,.82):/esmoquin|tricolor/.test(R.coat)?R.bellyColor:s.skin};
// a point of a limb: t counts the sections downwards, q goes from the outer edge (0) to the inner one (1)
const leg=(L,t,q)=>{const i=Math.min(L.length-2,Math.floor(t)),f=t-i,a=L[i],b=L[i+1];return[lerp(lerp(a[0],b[0],f),lerp(a[2],b[2],f),q),lerp(a[1],b[1],f)]},
 arm=(A,t,q)=>{const i=Math.min(A.length-2,Math.floor(t)),f=t-i,a=A[i],b=A[i+1];return[lerp(lerp(a[0],b[0],f),lerp(a[2],b[2],f),q),lerp(lerp(a[1],b[1],f),lerp(a[3],b[3],f),q)]};
// the section where a limb passes a given height
const tAt=(at,M,y)=>{let lo=0,hi=M.length-1.001;for(let i=0;i<18;i++){const m=(lo+hi)/2;at(M,m,0)[1]<y?lo=m:hi=m}return lo};
// bands on a limb. ys: heights of the outer edge; th: thickness there
const LEGS=[872,922,972,1022,1078,1128,1176,1224,1268],ARMS=[398,436,474,512,556,590,622];
const bandF=(x,at,M,ys,c,th,k)=>mir(x,()=>ys.forEach((y,i)=>{const e=y=>at(M,tAt(at,M,y),-.25),p=(y,q)=>at(M,tAt(at,M,y),q),h=th*(i%2?.8:1),d=k=='b'?.78:.60-(i%3)*.08;
  poly(x,[e(y),p(y+2,.25),p(y+h*.9,d),p(y+h*.95,.3),e(y+h)],c);if(i%2==0)poly(x,[p(y+24,1.3),p(y+26,.84),p(y+30,.62),p(y+36,.86),p(y+38,1.3)],c)}));
const bandS=(x,ys,c,th)=>ys.forEach((y,i)=>{const h=th*(i%2?.8:1);poly(x,[[-220,y+2],[-30,y-1],[18,y+2],[70,y-2],[220,y],[220,y+h],[62,y+h*.9],[16,y+h*1.25],[-24,y+h*.85],[-220,y+h]],c)});
// spots scattered over a rectangle, evenly but never in rows
const field=(x0,x1,y0,y1,step,f)=>{for(let y=y0,i=0;y<y1;y+=step,i++)for(let a=x0,j=0;a<x1;a+=step*1.12,j++){const u=hash(i*3+1,j*7+2),v=hash(i*5+3,j*11+4);f(a+(i%2)*step*.56+(v-.5)*step*.34,y+(u-.5)*step*.34,u,v)}};
const spot=(x,a,y,r,c,s,n=7)=>poly(x,Array.from({length:n},(_,i)=>{const t=i/n*2*Math.PI+s*6,q=r*(.82+.34*hash(i+1,s*50));return[a+Math.cos(t)*q,y+Math.sin(t)*q]}),c);
const rosette=(x,a,y,r,S,c,u,v)=>{spot(x,a,y,r,S,u,8);spot(x,a,y,r*.56,tone(c,.80),v,6);const g=v*6.28;poly(x,[[a,y],[a+Math.cos(g)*r*1.5,y+Math.sin(g)*r*1.5],[a+Math.cos(g+.6)*r*1.5,y+Math.sin(g+.6)*r*1.5]],c)};
const dots=(x,K,S,c,x0,x1,y0,y1)=>K=='rosetas'?field(x0,x1,y0,y1,30,(a,y,u,v)=>rosette(x,a,y,10+u*3,S,c,u,v)):field(x0,x1,y0,y1,21,(a,y,u)=>spot(x,a,y,4.6+u*2,S,u,6));
// gloves and stockings with a ragged edge. y: where they start
const saw=(y,a0,a1)=>{const o=[];for(let a=a0,i=0;a<=a1;a+=11,i++)o.push([a,y+(i%2?11:0)]);return o};
const sock=(x,y,c)=>poly(x,[...saw(y,-420,420),[420,1500],[-420,1500]],c);
const glove=(x,A,t,c)=>mir(x,()=>{const q=[];for(let i=0;i<=8;i++)q.push(arm(A,t+(i%2?.16:0),-.5+i*.25));const e=arm(A,A.length-1.001,-.5),f=arm(A,A.length-1.001,1.5),d=[e[0]-q[0][0],e[1]-q[0][1]];poly(x,[...q,[f[0]+d[0],f[1]+d[1]],[e[0]+d[0],e[1]+d[1]]],c)});
// ---- scales: leaves that hang one over the next
const leaves=(x,R,c,k,x0,x1,y0,y1,w=19)=>{if(R.scaleStyle=='liso')return;const gap=tone(c,.66),K=R.scaleStyle,h=w*.86,M=Math.max(Math.abs(x0),Math.abs(x1));for(let i=0,y=y0;y<y1;y+=h,i++)for(let j=Math.floor(x0/w);j<=x1/w;j++){const a=(j+(i%2)/2)*w,d=s=>[[a,y-h*.58*s],[a+w*.5*s,y-h*.25*s],[a+w*.44*s,y+h*.34*s],[a,y+h*.86*s],[a-w*.44*s,y+h*.34*s],[a-w*.5*s,y-h*.25*s]];
  poly(x,d(1.1),gap);poly(x,d(.86),scaleAt(K,k=='s'?tone(c,.90):c,R.scaleColor,K=='degradado'?380:y/.62,K=='franjas'?0:k=='b'?6.6-Math.abs(a)/M*.8:k=='s'?4.6-a/40:2.6+Math.abs(a)/M*2,i+Math.round(y0),K=='mosaico'?Math.abs(j):j))}};
// ---- called while the skin is painted, before the underwear
export function beastBody(X,x,k){const{s,B}=X,R=s.race,c=s.skin,S=R.stripeColor,cream=R.bellyColor,L=B.D.leg,T=B.D.torso,K=R.coat;
 if(!cat(s)){leaves(x,R,c,k,-150,150,288,1350);return}
 const wide=T[1][1]||80,hip=L[0][0],sh=tone(c,.84);
 if(K=='rayas'){bandF(x,leg,L,LEGS,S,17,k);mir(x,()=>{const o=Math.max(wide,hip)+30;if(k=='b'){for(let i=0;i<9;i++){const y=338+i*50;poly(x,[[-2,y],[10,y+4],[wide*.62,y+30+(i%2)*6],[wide*.34,y+30],[10,y+18],[-2,y+16]],S)}}
   for(let i=0;i<9;i++){const y=372+i*50;poly(x,[[o,y],[wide*.82,y+4],[wide*(i%2?.60:.70),y+15],[wide*.84,y+17],[o,y+18]],S)}})}
 else if(/rosetas|motas/.test(K))dots(x,K,S,c,-150,150,310,K=='motas'?1290:1260);
 else if(K=='siames'){sock(x,1030,mixc(c,S,.28));sock(x,1120,mixc(c,S,.55));sock(x,1205,pawColor(s))}
 else if(K=='tricolor'){poly(x,k=='b'?[[-150,300],[20,300],[52,420],[14,540],[-34,610],[-150,560]]:[[wide*.5,300],[190,300],[190,560],[wide*.9,520]],S);mir(x,()=>poly(x,[[20,900],[150,880],[150,1075],[92,1100],[66,1030],[40,990]],S));sock(x,1190,cream)}
 else if(K=='esmoquin')sock(x,1200,cream);
 // the pale chest, with a ragged edge, down to the hips
 if(k=='f'&&K!='siames')mir(x,()=>{const o=[[-2,280],[B.D.neck[0]*.7,280]];for(let i=0,y=330;y<760;y+=26,i++)o.push([wide*(y<420?.50:y<600?.44:.36)+(i%2?9:-3),y]);poly(x,[...o,[-2,790]],cream)})}
export function beastArms(X,x,k){const{s,B}=X,R=s.race,c=s.skin,S=R.stripeColor,A=B.D.arm,K=R.coat,n=A.length-1;
 if(!cat(s)){leaves(x,R,c,k,-330,330,326,730,17);return}
 if(K=='rayas')bandF(x,arm,A,ARMS.map(y=>y+(A.at(-1)[1]-637)*(y-340)/300),S,13,k);
 else if(/rosetas|motas/.test(K))dots(x,K,S,c,-330,330,320,700);
 else if(K=='siames')[[.35,.28],[.62,.55]].forEach(([t,m])=>glove(x,A,n-1+t,mixc(c,S,m)));
 else if(K=='tricolor')mir(x,()=>poly(x,[arm(A,.5,-.4),arm(A,.7,.5),arm(A,1.1,.9),arm(A,n-.8,.55),arm(A,n-.6,-.4)],S));
 if(pawColor(s)!=c)glove(x,A,n-.24,pawColor(s))}
// profile of arms and legs; x runs from the front (left) to the back
function beastSide(X,x){const{s,B}=X,R=s.race,c=s.skin,S=R.stripeColor,K=R.coat,base=c,A=B.D.arm,low=A.at(-1)[1];fillAll(x,base);
 if(!cat(s)){leaves(x,R,c,'s',-90,110,320,1360,18);return}
 const upto=(y,f)=>{x.save();x.beginPath();x.rect(-500,0,1000,y);x.clip();f();x.restore()};
 if(K=='rayas'){bandS(x,ARMS.map(y=>y+(low-637)*(y-340)/300),S,13);bandS(x,LEGS,S,17)}
 else if(/rosetas|motas/.test(K))dots(x,K,S,base,-110,120,320,1270);
 else if(K=='siames'){sock(x,1030,mixc(base,S,.28));sock(x,1120,mixc(base,S,.55));sock(x,1205,pawColor(s));upto(790,()=>{sock(x,low-72,mixc(base,S,.35));sock(x,low-30,pawColor(s))});x.save();x.beginPath();x.rect(-500,790,1000,240);x.clip();fillAll(x,base);x.restore()}
 else if(/tricolor|esmoquin/.test(K)){if(K=='tricolor'){poly(x,[[-200,420],[200,400],[200,545],[20,560],[-200,530]],S);poly(x,[[-200,900],[200,880],[200,1075],[20,1100],[-200,1060]],S)}upto(800,()=>sock(x,low-26,R.bellyColor));upto(900,()=>{});x.save();x.beginPath();x.rect(-500,790,1000,90);x.clip();fillAll(x,base);x.restore();sock(x,K=='tricolor'?1190:1200,R.bellyColor)}}
// ---- the tail: y0..y1 is its length when straight
export function beastTail(X,x,k,y0,y1){const{s}=X,R=s.race,c=s.skin,S=R.stripeColor,K=R.coat,at=u=>lerp(y0,y1,u),base=k=='s'?tone(c,.94):c,ring=(u,h,q=S)=>poly(x,[[-900,at(u)],[-20,at(u)+5],[20,at(u)-3],[900,at(u)+3],[900,at(u)+h],[14,at(u)+h+4],[-16,at(u)+h-3],[-900,at(u)+h+2]],q),tip=(u,q)=>poly(x,[...saw(at(u),-902,902),[902,at(1)+400],[-902,at(1)+400]],q);
 fillAll(x,base);
 if(!cat(s)){leaves(x,R,c,k,k=='s'?-60:-70,k=='s'?560:130,y0-60,y1+60,18);if(k=='f')for(let y=y0-40,i=0;y<y1;y+=20,i++){const u=clamp((y-y0)/(y1-y0)),w=lerp(30,3,u),m=u*u*78;poly(x,[[m-w,y],[m+w,y],[m+w*.9,y+17],[m,y+23],[m-w*.9,y+17]],R.bellyColor);line(x,[[m-w*.9,y+17],[m,y+23],[m+w*.9,y+17]],shadow(R.bellyColor),2.4)}return}
 if(K=='rayas'){for(const u of[.06,.17,.28,.39,.50,.61,.72])ring(u,20);tip(.83,S)}
 else if(/rosetas|motas/.test(K)){dots(x,K,S,base,-80,460,y0-40,at(.60));for(const u of[.62,.72,.81])ring(u,K=='motas'?15:18);tip(.90,K=='motas'?R.bellyColor:S)}
 else if(K=='liso')tip(.84,S);
 else if(K=='siames'){tip(.28,mixc(base,S,.28));tip(.50,mixc(base,S,.55));tip(.70,mixc(base,S,.82))}
 else if(K=='tricolor'){tip(.30,S);tip(.72,R.bellyColor)}else tip(.78,R.bellyColor)}
export const tailGirth=s=>{const k=1+((MANES[s.race.mane]||MANES.normal).k-1)*.4;return[25,26,27,27,26,24,19,2].map(v=>v*k)};
// arms and legs turn to their side drawing where they face sideways; the trunk and whatever the underwear covers stay as they are
export function sideSkin(part){for(const F of part.F){const a=/^brazo_/.test(F.chart),P=F.f.map(i=>part.px[i]);if(!a&&!(/^cuerpo_/.test(F.chart)&&P.every(p=>p[1]>870)))continue;const u=P[2].map((v,i)=>v-P[0][i]),w=P[3].map((v,i)=>v-P[1][i]),nx=u[1]*w[2]-u[2]*w[1],nz=u[0]*w[1]-u[1]*w[0];if(Math.abs(nx)>Math.abs(nz)*1.05){F.chart='pelo_s';F.uv=P.map(p=>[-p[2],p[1]])}}}
// ---- paws, claws and tufts
export function pelt(X){const{s,B,paint,flat,put,parts}=X;if(!isBeast(s))return;paint('pelo',x=>beastSide(X,x),1.1);if(!cat(s))return;const J=B.joints,A=B.D.arm,L=B.D.leg,c=s.skin,pc=pawColor(s),R=s.race,both=f=>{f('L',1);f('R',-1)},acc=n=>s.accessories.some(a=>n.test(a.type)),is=n=>parts.some(p=>n.test(p.name));
 flat('garra','#3a2e2a',.4);flat('mechon',tone(c,.90),.4);
 const g=new Shape('Garras',{layer:11,mat:'tela'});
 if(!acc(/^(guantes|manoplas|guantelete|brazo_mec)/)&&!is(/Guantelete|Manopla/))both((S,m)=>{for(const f of['Index','Middle','Ring','Pinky','Thumb']){const a=J['~'+f+'0'+S],b=J['~'+f+'1'+S];if(!a||!b)continue;const n=f=='Thumb'?f+'Tip'+S:f+'End'+S,d=[0,1,2].map(i=>b[i]-a[i]),u=norm(d),B0=B.part,V=B0.px.filter((p,i)=>(B0.W[i]?.[n]||0)>.5).map(p=>[p,p[0]*u[0]+p[1]*u[1]+p[2]*u[2]]).sort((p,q)=>q[1]-p[1]).slice(0,4);if(V.length<3)continue;
   /* the claw leaves from the very end of the finger, wherever this hand has it */const e=[0,1,2].map(i=>V.reduce((t,q)=>t+q[0][i],0)/V.length),w=Math.min(5,Math.max(2.6,Math.max(...V.map(q=>Math.hypot(...q[0].map((v,i)=>v-e[i]))))*.62));g.blade([{p:add(e,mul(u,-7)),w,t:w},{p:add(e,mul(u,4)),w:w*.8,t:w*.8},{p:add(add(e,mul(u,15)),[-m*4,0,0]),w:.8,t:.8}],n,'garra',{side:[0,0,1]})}});
 if(none(s.shoes.type)||s.shoes.type=='descalzo'){X.cover.add('pie');const p=new Shape('Patas',{layer:3,mat:'escama',sides:true}),w=Math.max(.8,(L[5][0]-L[5][2])/52);paint('pata',x=>{fillAll(x,pc);if(/rosetas|motas/.test(R.coat))field(-220,220,1244,1350,21,(a,y,q)=>spot(x,a,y,3.6+q*2,R.stripeColor,q,6))},1);
  both((S,m)=>{const x0=J.FootL[0]+1,put2=(sh,P,W,ch,o={})=>{const n0=sh.px.length;sh.blade(P.map(([a,y,z,q,t])=>({p:[m*(x0+a*w),y,z],w:q*w,t})),W,ch,{side:[1,0,0],...o});for(let i=n0;i<sh.px.length;i++)if(sh.px[i][1]>1396){sh.px[i][1]=1396;sh.P[i][1]=(1397-1396)/1354}},foot=q=>q[1]<1276?{['Shin'+S]:1}:q[2]>54?{['Toes'+S]:.7,['Foot'+S]:.3}:{['Foot'+S]:1},toe={['Toes'+S]:1};
   put2(p,[[0,1246,-20,25,28],[0,1284,-22,27,31],[0,1322,-16,31,33],[2,1352,6,37,31],[4,1368,40,42,25],[5,1376,72,42,19]],foot,'pata',{sides:8});
   for(const[o,l]of[[-31,.86],[-10,1.04],[12,1.06],[34,.90]]){const z=q=>58+(q-58)*l;put2(p,[[o*.8,1362,44,9,12],[o,1370,z(78),13,18],[o*1.05,1376,z(100),13,17],[o*1.08,1384,z(117),9,10]],toe,'pata',{sides:6});put2(g,[[o*1.08,1380,z(112),4.4,4.6],[o*1.1,1384,z(125),3.4,3.4],[o*1.11,1394,z(135),.8,.8]],toe,'garra')}});put(p)}
 g.inkW=g.P.map(()=>.5);if(g.F.length)put(g);
 // tufts where the clothes leave the fur in sight: elbows, calves and the chest
 const t=new Shape('Mechones',{layer:9,mat:'pelo'}),coat=!none(s.outer.type)&&!/^capa$/.test(s.outer.type),dress=!none(s.dress.type),sl=dress?'x':none(s.top.type)||/sin_mangas|chaleco|tirantes|strapless|vendado/.test(s.top.type)?'ninguna':s.top.sleeve,k=(MANES[R.mane]||MANES.normal).k,
  tuft=(P,W,ch)=>t.blade(P.map(([x,y,z,w,h])=>({p:[x,y,z],w,t:h??w*.55})),W,ch,{side:[0,0,1]});
 if(!coat&&/ninguna|corta/.test(sl)&&none(s.armor.arms)&&!is(/^Mangas/)&&!acc(/brazales|guantelete|brazo_mec|vendas/))both((S,m)=>{const i=A.length-1,e=A[i-1],h=A[i],mid=(u,b)=>[m*(lerp(e[0],h[0],u)-4+b),lerp(e[1],h[1],u),lerp(e[4]+e[5],h[4]+h[5],u)/2-8];for(const[u,l]of[[.02,1],[.20,.78]]){const a=mid(u,0),d=[m*16*k,l*36*k,-26*k];tuft([[...a,15],[a[0]+d[0]*.5,a[1]+d[1]*.45,a[2]+d[2]*.5,11],[a[0]+d[0],a[1]+d[1],a[2]+d[2],1]],{['Forearm'+S]:1},'mechon')}});
 if(/descalzo|ninguno/.test(s.shoes.type)&&/short|falda|ninguno|bermuda/.test(s.bottom.type)&&!dress&&none(s.armor.legs)&&none(s.legwear?.type||'ninguno'))both((S,m)=>{const a=L[4],x=m*(a[0]+a[2])/2;for(const[y,l]of[[1130,1],[1178,.75]]){const z=lerp(a[5],L[5][5],(y-1063)/218)+10;t.blade([{p:[x+m*6,y,z],w:13,t:8},{p:[x+m*8,y+20*l,z-20*k],w:9,t:5},{p:[x+m*9,y+44*l*k,z-28*k],w:1,t:1}],{['Shin'+S]:1},'mechon',{side:[1,0,0]})}});
 t.inkW=t.P.map(()=>.6);if(t.F.length)put(t)}
