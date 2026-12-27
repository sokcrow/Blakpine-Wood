// folk.js — what sets apart the peoples that are almost human: ears and feet of a rabbit, ears of feathers, a round tail,
// the soft muzzle of a hare. Sheet pixels like the rest.
import {add,mul,norm,smooth} from './mesh.js';
import {Shape} from './kit.js';
import * as D from './paint.js';
import {handOf,webs} from './hand.js';
const{poly,line,mir,fillAll,shadow,tone}=D,both=f=>{f(1,'L');f(-1,'R')},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const HARE=/^conejo/,furOf=s=>s.race.furColor||s.hair.color;
const PINK='#e9a9a4',UP=[[40,82,8,13,9],[45,40,0,20,11],[54,-22,-12,26,10],[62,-84,-28,24,8],[65,-134,-46,14,6],[64,-164,-58,1,1]],LOP=[[42,74,2,14,11],[66,28,-2,20,13],[100,22,-4,24,13],[128,60,2,29,12],[138,126,10,33,10],[136,196,16,31,9],[128,252,20,20,7],[122,286,20,1,1]];
// a leaf of fur with a pink hollow; they stand over any hairdo and pass through an open hat
export function hareEars(X){const{s,B,flat,paint,put}=X,k=s.body.ear,c=furOf(s),g=new Shape('Orejas de conejo',{layer:12,mat:'tela'}),e=s.body.ears||1,V=Math.min(1.15,Math.max(.95,s.hair.volume||1));
 paint('oreja_c',x=>fillAll(x,c),.6);flat('oreja_r',D.lum(c)<.25?tone(PINK,.78):PINK,.3);
 both(m=>{const lop=k=='conejo_caido'||k=='conejo_mixto'&&m<0,P=(lop?LOP:UP).map(([x,y,z,w,t])=>[44+(x-44)*(lop?1:e),80+(y-80)*e,z,w*(.5+e*.5),t]),
   side=lop?[-m*.62,0,.78]:[m*.94,0,-.34],n=lop?[-.78,0,-.62]:[.34,0,.94],at=([x,y,z],o=0)=>B.hp([m*(x*V+n[0]*o),y,z+n[2]*o]);
  g.blade(P.map(p=>({p:at(p),w:p[3],t:p[4]})),'Head','oreja_c',{sides:6,side});
  g.blade(P.slice(lop?2:1).map((p,i,a)=>({p:at(p,p[4]*(i==a.length-1?0:.5)),w:Math.max(.8,p[3]*.58),t:Math.max(.8,p[4]*.62)})),'Head','oreja_r',{sides:6,side})});
 g.inkW=g.P.map(()=>.7);put(g)}
// three feathers swept back where an ear would be
export function plumeEars(X){const{s,B,flat,put}=X,R=s.race,e=s.body.ears||1,g=new Shape('Orejas de plumas',{layer:12,mat:'tela'});['coatColor','plumeColor','bellyColor'].forEach((k,i)=>flat('oreja_p'+i,R[k],.3));
 both(m=>{const o=[B.earX+4,204,-12];for(const[d,l,w,ch]of[[[.78,-.66,-.40],104,16,0],[[.98,-.20,-.38],96,15,1],[[.90,.30,-.36],72,12,2],[[.80,-.34,-.10],50,13,0]]){const u=norm(d),sd=norm(cross(u,[.75,0,.6]));
  g.blade([[-.08,.45],[.22,.85],[.55,1],[.85,.68],[1,.06]].map(([t,k])=>{const p=add(o,mul(u,l*e*t));return{p:B.hp([m*p[0],p[1],p[2]+(ch==0&&l<40?5:0)]),w:Math.max(.8,w*k),t:Math.max(.8,2.8*(1-t*.5))}}),'Head','oreja_p'+ch,{side:[m*sd[0],sd[1],sd[2]]})}});g.inkW=g.P.map(()=>.7);put(g)}
// fins where the ears would be: one folded sheet on ribs, with a hollow between every two. [angle from level, length] of each rib
export const FINS={aleta_abanico:[[-72,104],[-42,128],[-12,126],[18,104],[48,74]],aleta_larga:[[-48,142],[-27,182],[-6,158],[15,118],[38,80]],aleta_corta:[[-60,74],[-22,88],[16,80],[52,60]]};
export function finEars(X){const{s,B,paint,flat,put}=X,T=FINS[s.body.ear],c=s.race.finColor,e=(s.body.ears||1)*Math.min(1.12,Math.max(.95,s.hair.volume||1)),g=new Shape('Orejas de aleta',{layer:12,mat:'tela'}),r=new Shape('Varillas de las aletas',{layer:12,mat:'tela'});
 flat('aleta_m',c,.3);flat('aleta_v',tone(c,.66),.3);
 both(m=>{const o=[B.earX-7,200,-6],A=[.86,0,-.51],V=[.10,1,-.10],n=norm(cross(V,A)),dir=d=>{const a=d*Math.PI/180;return norm(add(mul(A,Math.cos(a)),mul(V,Math.sin(a))))},at=(p,k=0)=>B.hp([m*(p[0]+n[0]*k),p[1]+n[1]*k,p[2]+n[2]*k]),
   ray=[];T.forEach(([a,l],i)=>{ray.push([dir(a),l*e,1]);const q=T[i+1];if(q)ray.push([dir((a+q[0])/2),(l+q[1])/2*.80*e,0])});
  const rows=[.10,.38,.70,1].map(t=>{const P=ray.map(([d,l,rib])=>[add(o,add(mul(d,l*t),[0,d[1]*10,0])),(rib?3.4:-2.4)*t,1.7*(1-t*.6)]);return g.ring([...P.map(([p,k,w])=>at(p,k+w)),...[...P].reverse().map(([p,k,w])=>at(p,k-w))],'Head')});
  g.loft(rows,'aleta_m',{flip:m<0});g.cap(rows[0],'aleta_m',m<0);g.cap([...rows.at(-1)],'aleta_m',m>0);
  ray.forEach(([d,l,rib])=>rib&&r.blade([[.06,4.6],[.45,3.6],[.85,2.4],[1.05,.8]].map(([t,w])=>({p:at(add(o,add(mul(d,l*t),[0,d[1]*10,0])),3.4*t),w,t:w})),'Head','aleta_v',{side:[m*n[0],n[1],n[2]]}))});
 g.inkW=g.P.map(()=>.7);r.inkW=r.P.map(()=>.4);put(g);put(r)}
export function webbing(X){const{s,B,flat,put,parts}=X;if(s.accessories.some(a=>/^(guantes|manoplas|guantelete|brazo_mec)/.test(a.type))||parts.some(p=>/Guantelete/.test(p.name)))return;
 const g=new Shape('Membranas de los dedos',{layer:1,mat:'tela'});flat('membrana',s.race.finColor,.3);both((m,S)=>webs(g,handOf(B.D,m),S,m,'membrana'));g.inkW=g.P.map(()=>.4);put(g)}
// a long furry foot flat on the floor: broad toes, tufts at the ankle, no shoes
export function hareFeet(X){const{s,B,paint,flat,put}=X,J=B.joints,c=furOf(s),q=(B.fem?.90:1)*(/^nino/.test(s.body.build)?.92:1),x=J.FootL[0]+2,g=new Shape('Patas de conejo',{layer:3,mat:'tela'}),k=new Shape('Pelo de las patas',{layer:4,mat:'tela'});X.cover.add('pie').add('pierna6');
 paint('pata',x=>fillAll(x,c),.8);paint('pata_d',x=>fillAll(x,tone(c,1.05)),.6);[1,.87,1.1].forEach((t,i)=>flat('pata_'+i,tone(c,t),.3));
 both((m,S)=>{const foot={['Foot'+S]:1},toe=p=>{const u=smooth(44,84,p[2]);return u>0?u<1?{['Toes'+S]:u,['Foot'+S]:1-u}:{['Toes'+S]:1}:foot},put2=(P,W,ch,o={})=>{const n=g.px.length;g.blade(P.map(([a,y,z,w,t])=>({p:[m*(x+a*q),y,z],w:w*q,t})),W,ch,{side:[1,0,0],sides:8,...o});for(let i=n;i<g.px.length;i++)if(g.px[i][1]>1396){g.px[i][1]=1396;g.P[i][1]=1/1354}};
  put2([[0,1248,-16,22,23],[0,1284,-20,26,29],[0,1326,-20,25,28],[0,1356,-16,20,22]],p=>p[1]<1270?{['Shin'+S]:1}:foot,'pata');
  put2([[0,1366,-52,12,14],[0,1360,-34,24,30],[1,1354,-4,29,38],[3,1364,42,32,30],[5,1370,84,33,25],[6,1376,112,28,18]],toe,'pata');
  for(const[a,l,w]of[[-21,-6,12.5],[5,6,14.5],[30,-3,12.5]])put2([[a*.8,1368,70,8,14],[a,1370,104+l*.5,w,20],[a*1.06,1376,132+l,w,18],[a*1.06,1384,146+l,w*.62,9]],toe,'pata_d',{sides:6});
  // two rings of tufts close the ankle
  for(let r=0;r<2;r++)for(let i=0;i<8;i++){const t=(i+r*.5)/8*2*Math.PI,o=[Math.sin(t),0,Math.cos(t)],p=[m*x+o[0]*21*q,1262+r*24,-20+o[2]*24*q],d=norm([o[0]*.40,1,o[2]*.40]),sd=norm(cross(d,o)),l=(40+(i%2)*9)*q;k.blade([[0,.55],[.42,1],[1,.08]].map(([u,h])=>({p:add(p,mul(d,l*u)),w:Math.max(.8,12*q*h),t:Math.max(.8,5*(1-u))})),foot,'pata_'+(i+r)%3,{side:sd})}});
 g.inkW=g.P.map(()=>.8);k.inkW=k.P.map(()=>.6);put(g);put(k)}
// a ball of fur under the belt
export function pompon(X,y0,z){const{s,flat,put}=X,c=furOf(s),g=new Shape('Cola pompón',{layer:12,mat:'tela'}),k=/^nino/.test(s.body.build)?.8:1,o=[0,y0-14,z-20*k];[1.06,.92,1.16].forEach((t,i)=>flat('pompon_'+i,tone(c,t),.3));
 g.blade([[-26,4],[-18,20],[0,28],[18,22],[27,5]].map(([a,w])=>({p:add(o,[0,a*k,0]),w:w*k,t:w*k*.9})),'Hips','pompon_0',{sides:8,side:[1,0,0]});
 let n=0;for(const[v,N]of[[-.6,5],[-.05,7],[.5,6]])for(let i=0;i<N;i++){const a=(i-(N-1)/2)/N*Math.PI*1.25,h=Math.sqrt(1-v*v),u=norm([Math.sin(a)*h,v,-Math.cos(a)*h]),d=norm(add(u,[0,.75,0])),sd=norm(cross(d,u));g.blade([[-.1,.5],[.40,1],[1,.08]].map(([t,w])=>({p:add(add(o,mul(u,19*k)),mul(d,25*k*t)),w:Math.max(.8,11*w*k),t:Math.max(.8,6*(1-t)*k)})),'Hips','pompon_'+n++%3,{side:sd})}
 g.inkW=g.P.map(()=>.6);put(g)}
// painted: a pale muzzle, the split lip and the dots of the whiskers
export function hareFace(X,x,k){if(X.s.race.nose!='conejo'||k!='f')return;const c=X.s.skin,d=shadow(c),p=D.lum(c)<.3?tone(c,1.28):tone(c,1.10,[1,1.01,1.02]);
 mir(x,()=>poly(x,[[0,236],[9,236],[20,241],[26,250],[22,259],[10,264],[0,263]],p));line(x,[[0,242],[0,250]],d,2.4);mir(x,()=>line(x,[[0,250],[6,253.5],[14,251]],d,2.2));mir(x,()=>{for(const[a,b]of[[18,244],[24,249],[19,253]])line(x,[[a,b],[a+1.5,b+.6]],d,2.4)})}
