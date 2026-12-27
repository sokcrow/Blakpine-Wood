// bird.js — bird folk. The head, neck and plumage are those of a real kind of bird; wings grow from the back and leave the arms free.
// Hands have three fingers and a thumb, all with talons; legs stand on three long toes and one behind. Sheet pixels like the rest.
import {clamp,lerp,add,mul,norm,smooth} from './mesh.js';
import {Shape} from './kit.js';
import {tailRig} from './tail.js';
import {WINGS} from './wing.js';
import {BIRDS,drape,laid} from './birdhead.js';
import * as D from './paint.js';
const{poly,line,mir,fillAll,shadow,tone,INK}=D,both=f=>{f(1,'L');f(-1,'R')},mix3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export{BIRDS,BIRD_LIST,kindOf,birdHead,eyeOf,birdLobe}from './birdhead.js';
export const COLORS=['skin','crownColor','bellyColor','plumeColor','beakColor','cereColor','legColor','eye'];
const pl=(X,n,c,d=.35)=>X.flat(n,c,d);
// a feather: a flat leaf from p along d. w half width, l length, n: which way its face looks
const leaf=(g,p,d,n,l,w,W,ch,o={})=>{const s=norm(cross(d,n)),up=o.lift||0;g.blade([[-.02,.30],[.18,.72],[.55,1],[.84,.80],[1,.10]].map(([t,k])=>({p:add(add(p,mul(d,l*t)),mul(n,up*Math.sin(Math.PI*Math.min(1,t))*l)),w:Math.max(.8,w*k),t:Math.max(.7,Math.min(3.4,w*.16)*(1-t*.5))})),W,ch,{side:s,...o})};
const tuft=(g,p,d,n,l,w,W,ch)=>{const s=norm(cross(d,n));g.blade([[0,.6],[.42,1],[1,.08]].map(([t,k])=>({p:add(p,mul(d,l*t)),w:Math.max(.7,w*k),t:Math.max(.7,w*.30*(1-t))})),W,ch,{side:s})};

// ---- neck, bib and forearms: feathers in layers from the head to whatever is worn
// the plumage of the bird folk is their skin; the elnae have human skin and a plumage of its own colour
const hue=s=>s.race.type=='elnae'?s.race.coatColor:s.skin;
const tones=(X,q)=>{pl(X,'gola_1',q);pl(X,'gola_2',tone(q,.88));pl(X,'gola_3',tone(q,1.08))};
export function birdBody(X){const{s,B,paint,put,parts}=X,R=s.race,b=BIRDS[R.bird],D0=B.D,A=D0.arm,c=s.skin,bl=R.bellyColor,no=v=>v=='ninguno',acc=n=>s.accessories.some(a=>n.test(a.type)),is=n=>parts.some(p=>n.test(p.name)),
 coat=!no(s.outer.type)&&!/^capa$/.test(s.outer.type),dress=!no(s.dress.type),nude=no(s.top.type)&&!coat&&!dress&&no(s.vest.type)&&no(s.armor.chest)&&no(s.swim.type),sl=dress?'x':no(s.top.type)||/sin_mangas|chaleco|tirantes|strapless|vendado/.test(s.top.type)?'ninguna':s.top.sleeve,open=!coat&&!is(/^Mangas/);
 const[,f,bk]=D0.neck;tones(X,bl);
 // the human neck shrinks to a core inside this one
 {const q=B.part,z0=(f+bk)/2;q.px.forEach((p,i)=>{const W=q.W[i];if(!W.Neck&&!W.Head||p[1]<186||p[1]>316)return;const k=lerp(.42,1,smooth(290,316,p[1]));p[0]*=k;p[2]=z0+(p[2]-z0)*k;q.P[i]=[p[0]/1354,q.P[i][1],p[2]/1354]})}
 const h=new Shape('Pecho de plumas',{layer:7,mat:'tela'});
 if(nude)for(let r=0;r<3;r++)for(let i=-2;i<3;i++){const y=330+r*26+Math.abs(i)*-3,x=i*22+(r%2)*11;if(Math.abs(x)>56-r*9)continue;const z=X.zAt(clamp(y+10,X.Y[0],X.Y[6]),2);tuft(h,[x,y,Math.min(z,f+30)+2],norm([x*.004,1,.10]),[0,0,1],34,13,{Chest:1},'gola_'+(1+(i+r+5)%3))}
 h.inkW=h.P.map(()=>.7);if(h.F.length)put(h);
 fringe(X,open,sl);talons(X);feet(X);if(R.type!='kenku')wings(X)}
// the elnae: only the legs, the wings and the fringe of the forearms
export function birdKin(X){const{s,parts}=X,no=v=>v=='ninguno',coat=!no(s.outer.type)&&!/^capa$/.test(s.outer.type),sl=!no(s.dress.type)?'x':no(s.top.type)||/sin_mangas|chaleco|tirantes|strapless|vendado/.test(s.top.type)?'ninguna':s.top.sleeve;fringe(X,!coat&&!parts.some(p=>/^Mangas/.test(p.name)),sl);feet(X);wings(X)}
function fringe(X,open,sl){const{s,B,put}=X,R=s.race,A=B.D.arm,c=hue(s),no=v=>v=='ninguno',acc=n=>s.accessories.some(a=>n.test(a.type));
 // forearms and shoulders: a fringe behind the arm where the sleeve leaves it bare
 pl(X,'brazo_1',c);pl(X,'brazo_2',tone(c,.84));pl(X,'brazo_3',R.plumeColor);const e=new Shape('Plumas de los brazos',{layer:10,mat:'tela'});
 if(open&&/ninguna|corta|codo|remangada/.test(sl)&&no(s.armor.arms)&&!acc(/brazales|guantelete|brazo_mec|vendas/))both((m,S)=>{const a=A[3],q=A[5],ax=norm([m*(q[0]-a[0]),q[1]-a[1],0]),n=norm([m*.62,-.1,-.8]);for(let i=0;i<5;i++){const t=/ninguna|corta/.test(sl)?i*.19:.45+i*.11,p=[m*lerp(lerp(a[0],q[0],t),lerp(a[2],q[2],t),.3),lerp(a[1],q[1],t),lerp((a[4]+a[5])/2,(q[4]+q[5])/2,t)-12];leaf(e,p,norm(add(mul(ax,.62),mul(n,.62))),norm([m*.8,0,.6]),58-i*6,10,{['Forearm'+S]:1},'brazo_'+(i%2?2:i==0?3:1))}});
 if(e.F.length){e.inkW=e.P.map(()=>.7);put(e)}}
function talons(X){const{s,B,flat,put,parts}=X,J=B.joints;if(s.accessories.some(a=>/^(guantes|manoplas|guantelete|brazo_mec)/.test(a.type))||parts.some(p=>/Guantelete/.test(p.name)))return;flat('garra','#2f2a2c',.4);const g=new Shape('Garras',{layer:11,mat:'tela'}),e=B.fem?.84:1;
 both((m,S)=>{for(const f of['Index','Middle','Ring','Thumb']){const a=J['~'+f+'0'+S],b=J['~'+f+'1'+S];if(!a||!b)continue;const d=[0,1,2].map(i=>b[i]-a[i]),L=Math.hypot(...d),u=mul(d,1/L),at=k=>add(b,mul(u,L*k));g.blade([{p:at(.50),w:6.6*e,t:6.4*e},{p:at(.92),w:6*e,t:5.8*e},{p:add(at(1.34),[-m*4,0,0]),w:3.6*e,t:3.6*e},{p:add(at(1.66),[-m*13,0,0]),w:.8,t:.8}],f=='Thumb'?f+'Tip'+S:f+'End'+S,'garra',{side:[0,0,1]})}});g.inkW=g.P.map(()=>.6);if(g.F.length)put(g)}
// legs of a bird: feathers down to the hock, then a thin scaled shank, three long toes ahead and one behind. Drawn where they end up
function feet(X){X.cover.add('pie').add('pierna6');const{s,B,paint,flat,put}=X,J=B.joints,g=new Shape('Pies de garra',{layer:3,mat:'escama'}),k=new Shape('Uñas',{layer:4,mat:'tela'}),q=B.fem?.88:1,hk=lerp(J.ShinL[1],J.FootL[1],.86),lc=s.race.legColor,c=hue(s);flat('garra','#2f2a2c',.4);
 paint('zanco',x=>{fillAll(x,lc);for(let y=hk;y<1400;y+=13)line(x,[[-300,y],[300,y]],shadow(lc),2.6)},1);paint('dedo_a',x=>{fillAll(x,tone(lc,1.06));for(let z=-200;z<300;z+=13)line(x,[[-300,1250+z],[300,1250+z]],shadow(lc),2.6)},1);pl(X,'calza_1',c);pl(X,'calza_2',tone(c,.84));pl(X,'calza_3',s.race.bellyColor);
 both((m,S)=>{const x=J.FootL[0]+3,put2=(sh,P,W,ch,o={})=>{const n0=sh.px.length;sh.blade(P.map(([a,y,z,w,t])=>({p:[m*(x+a),y,z],w:w*q,t:t*q})),W,ch,{side:[1,0,0],...o});for(let i=n0;i<sh.px.length;i++)if(sh.px[i][1]>1396){sh.px[i][1]=1396;sh.P[i][1]=1/1354}},foot=p=>p[1]<hk-10?{['Shin'+S]:1}:{['Foot'+S]:1},toe=p=>{const u=smooth(40,72,p[2]);return u>0?{['Toes'+S]:u,['Foot'+S]:1-u}:{['Foot'+S]:1}};
  // the feathered shin, closed with a cuff
  put2(g,[[0,hk-66,-38,19,20],[0,hk-40,-48,27,29],[0,hk-10,-60,27,30],[0,hk+20,-60,18,19]],foot,'calza_1',{sides:8});
  for(let r=0;r<2;r++)for(let i=0;i<9;i++){const t=(i+r*.5)/9*2*Math.PI,o=[Math.sin(t),0,Math.cos(t)],p=[m*x+o[0]*21*q,hk-34+r*22,-50-r*6+o[2]*23*q];tuft(k,p,norm([o[0]*.42,1,o[2]*.42-.06]),o,(44+(i%2)*9)*q,11*q,{['Foot'+S]:1},r?'calza_'+(i%2?3:1):'calza_2')}
  put2(g,[[0,hk+8,-60,15,16],[1,hk+44,-50,13,14.5],[3,1318,-22,13.5,15],[4,1350,2,18,17],[4,1372,16,17,12]],foot,'zanco',{sides:8});
  // toes: outer, middle, inner and the one that points back
  for(const[o,l]of[[-46,.88],[3,1.12],[50,.92]]){const Q=(f,z)=>4+o*f*(z<40?.7:1);put2(g,[[Q(.10),1352,4,11,11],[Q(.34),1364,34*l,12,12.5],[Q(.66),1372,70*l,11.5,12],[Q(.92),1378,104*l,10.5,11]],toe,'dedo_a',{sides:6});put2(g,[[Q(.60),1370,62*l,13.5,13],[Q(.72),1372,76*l,13.5,13]],toe,'dedo_a',{sides:6});
   put2(k,[[Q(.90),1374,100*l,8.5,9],[Q(1.0),1368,122*l,7,8.5],[Q(1.06),1378,142*l,4.6,5.4],[Q(1.08),1395,154*l,.8,.8]],{['Toes'+S]:1},'garra',{sides:6})}
  put2(g,[[-2,1346,-4,11,11],[-6,1366,-30,10.5,10.5],[-9,1377,-54,9.5,10]],{['Foot'+S]:1},'dedo_a',{sides:6});put2(k,[[-8,1374,-50,8,8.5],[-10,1370,-70,6,7],[-11,1380,-88,4,4.6],[-12,1395,-96,.8,.8]],{['Foot'+S]:1},'garra',{sides:6})});put(g);put(k)}

// ---- wings, modelled folded: the wrist rides high beside the shoulder and the long feathers hang to the calves
export const WROOT=[40,376,-84];
function wings(X){const{s,B,paint,put,parts}=X,R=s.race,kid=/^(nino|adolescente)/.test(s.body.build),K=R.wingSize*(kid?.72:1)*(B.fem?.96:1),c=hue(s),dk=R.plumeColor,md=D.tone(c,.86),J=B.joints;if(K<.05)return;
 // behind whatever is worn on the back
 let z0=WROOT[2];for(const p of parts)if(!/Capa|Cabello|Arma|Escudo|Cabeza|Cola|Plumas|Gola/.test(p.name))for(const q of p.px)if(Math.abs(q[1]-WROOT[1])<34&&Math.abs(q[0])<70)z0=Math.min(z0,q[2]+6);
 const pat=R.bird,bars=/^(aguila|halcon|gorrion)$/.test(pat),y1=y=>WROOT[1]+(y-WROOT[1])*K;
 paint('ala_l',x=>{fillAll(x,c);x.fillStyle=pat=='guacamaya'?dk:md;x.fillRect(-900,y1(560),1800,900);for(const[a,b]of[[0,0]])x.fillStyle=dk;x.fillStyle=dk;x.beginPath();x.moveTo(-900,y1(760));for(let i=-45;i<46;i++)x.lineTo(i*20,y1(760)+(i%2?16:-10));x.lineTo(900,2000);x.lineTo(-900,2000);x.fill();if(bars)for(const y of[610,664,716])for(let i=-45;i<45;i+=1)line(x,[[i*20,y1(y)+(i%2)*7],[i*20+20,y1(y)+((i+1)%2)*7]],dk,8)},.5);
 paint('ala_s',x=>{fillAll(x,md);if(/loro|guacamaya/.test(pat)){x.fillStyle=R.bellyColor;x.fillRect(-900,y1(400),1800,y1(560)-y1(400))}x.fillStyle=pat=='ciguena'?dk:pat=='paloma'?dk:D.tone(md,.80);x.fillRect(-900,y1(660),1800,900);if(bars||pat=='paloma')line(x,[[-900,y1(590)],[900,y1(590)]],dk,bars?10:16)},.5);pl(X,'ala_c1',c);pl(X,'ala_c2',D.tone(c,.88));pl(X,'ala_c3',D.tone(c,1.10));const tri=pat=='guacamaya';if(tri)for(const[i,t]of[[1,1],[2,.9],[3,1.1]])pl(X,'ala_y'+i,D.tone(R.bellyColor,t));
 both((m,S)=>{const at=([x,y,z])=>[m*(WROOT[0]+(x-WROOT[0])*K),y1(y),z0+(z-WROOT[2])*K],W=WINGS[S],E=[104,452,-138],H=[150,262,-146],T=[164,372,-176],nn=norm([m*.74,-.10,.66]),g=new Shape('Ala '+S,{layer:13,mat:'tela'}),k=new Shape('Ala coberteras '+S,{layer:14,mat:'tela'}),dn=(a,b,q)=>norm([m*a,b,q]);
  const set=(b,p)=>J[b]=at(p);set(W[0],WROOT);set(W[1],E);set(W[2],H);[.12,.5,.88].forEach((t,i)=>set(W[3+i],mix3(H,E,t)));[.95,.6,.25].forEach((t,i)=>set(W[6+i],mix3(H,T,t)));set('~'+W[2],T);
  // the arm of the wing under its small feathers
  k.blade([[add(WROOT,[-2,-4,64]),15,13],[add(WROOT,[6,2,30]),17,17],[add(mix3(WROOT,E,.42),[0,-6,8]),22,19],[E,24,19],[mix3(E,H,.5),29,22],[add(mix3(E,H,.93),[-3,0,0]),30,24],[add(mix3(H,T,.02),[0,-15,0]),21,20],[mix3(H,T,.5),24,19],[mix3(H,T,1.2),12,10],[mix3(H,T,1.7),2,2]].map(([p,w,t])=>({p:at(p),w:w*K,t:t*K})),(p,i)=>!i?{Chest:1}:i<3?{[W[0]]:1}:i==3?{[W[0]]:.5,[W[1]]:.5}:i==4?{[W[1]]:1}:i==5?{[W[1]]:.6,[W[2]]:.4}:{[W[2]]:1},'ala_c1',{sides:6,side:[m*.4,0,-1]});
  /* every feather leans on two groups, so the fan opens evenly */const gw=(o,u)=>{const x=clamp(u)*2,i=Math.min(1,Math.floor(x)),f=x-i;return f<.02?{[W[o+i]]:1}:f>.98?{[W[o+i+1]]:1}:{[W[o+i]]:1-f,[W[o+i+1]]:f}},lay=(q,a)=>add(at(q),mul(nn,a*K));
  // ten primaries fan from the hand, nine secondaries hang from the forearm; each belongs to one of three groups that can open
  for(let i=0;i<10;i++){const u=i/9,p=mix3(T,H,u*.86),l=(i<2?700+i*46:772-(i-2)*30)*K;leaf(g,lay(p,-i*2.6),dn(.10-.10*u,1,-.20+.10*u),nn,l,31*K,gw(6,u),'ala_l',{lift:-.02})}
  for(let i=0;i<9;i++){const u=i/8,p=mix3(H,E,.04+u*.92);leaf(g,lay(p,-26-i*2.2),dn(-.02-.04*u,1,-.08+.04*u),nn,(560-u*170)*K,30*K,gw(3,u),'ala_s')}
  for(let i=0;i<2;i++)leaf(g,lay(mix3(E,WROOT,.12+i*.24),-44-i*3),dn(-.05,1,-.04),nn,(330-i*46)*K,29*K,{[W[5]]:1},'ala_s');
  // two rows of coverts on the outer face and one on the inner
  for(let r=0;r<2;r++){for(let i=0;i<7;i++){const u=i/6,p=mix3(T,H,u*.95);leaf(k,lay(p,9+r*7-i*.8),dn(.08-.08*u,1,-.16+.08*u),nn,(r?120:236)*K*(1-.12*u),21*K,gw(6,u),(tri&&!r?'ala_y':'ala_c')+(1+(i+r)%3))}
   for(let i=0;i<7;i++){const u=i/6,p=mix3(H,E,.02+u*.95);leaf(k,lay(p,5+r*7-i*.8),dn(-.03,1,-.06),nn,(r?112:218)*K*(1-.22*u),23*K,gw(3,u),(tri&&!r?'ala_y':'ala_c')+(1+(i+r*2)%3))}}
  // where it is born: a mantle of small feathers grows from the back, over the clothes, and covers the shoulder of the wing
  {const c0=at(WROOT),zb=c0[2]+4;for(let r=0;r<2;r++)for(let i=0;i<(r?7:9);i++){const a=lerp(-2.5,1.0,i/(r?6:8)),v=[-m*Math.cos(a)*1.0,-Math.sin(a),0],p=[c0[0]+v[0]*(r?-6:6),c0[1]+v[1]*(r?-6:6),zb-(r?13:4)],l=(r?44:64)*(.7+K*.3)*(v[1]<-.3?.72:1)*(kid?.8:1);laid(X,k,p,[v[0],v[1]+.25,r?-.02:.10],[0,0,-1],l,(r?15:17)*(.7+K*.3),r?{Chest:.5,[W[0]]:.5}:{Chest:1},{Chest:1},'ala_c'+(1+(i+r)%3),r?9:5)}
   // and another row hangs from the arm itself, down to the elbow
   for(let i=0;i<6;i++){const t=i/5,p=mix3(WROOT,E,-.05+t*.95);for(const q of[0,1])leaf(k,add(at(p),[0,(q?4:-15)*K,(-20-q*3)*K]),dn(q?.30:.12,1,-.14),[0,0,-1],(q?60:92)*K,(q?15:18)*K,{[W[0]]:1-t*.45,[W[1]]:t*.45},'ala_c'+(1+(i+q)%3))}}
  for(let i=0;i<6;i++){const u=i/5,f=u<.5;leaf(k,lay(f?mix3(T,H,u*2):mix3(H,E,(u-.5)*1.9),-58),dn(0,1,-.10),nn,180*K,25*K,f?gw(6,u*2):gw(3,u*2-1),'ala_c2')}
  g.inkW=g.P.map(()=>.7);k.inkW=k.P.map(()=>.65);put(g);put(k)});
 B.wing={mood:R.wings,energy:R.tailEnergy,face:s.face.expression,stern:0}}

// ---- a fan of stiff feathers under the belt
export function birdTail(X,y0,z){const{s,B,put}=X,R=s.race,b=BIRDS[R.bird],[len,op,n]=b.tail,pale=R.bird=='aguila_calva',kid=/^nino/.test(s.body.build),L=len*(kid?.7:1),c=pale?R.crownColor:hue(s),g=new Shape('Cola de plumas',{layer:12,mat:'tela'}),C=Array.from({length:8},(_,i)=>{const t=i/7;return[0,y0-12+L*t*.88,z+8-L*t*.44-12*Math.sin(t*3)]}),T=tailRig(B,C,{who:R.type=='kenku'?'kenku':'aviano',keep:0,girth:()=>.012}),d=norm([0,.88,-.44]),nn=norm([0,-.44,-.88]);
 const hot=R.bird=='gallo';X.paint('cola_a',x=>{fillAll(x,hot?R.plumeColor:tone(c,.90));x.fillStyle=pale?tone(c,.86):R.plumeColor;x.fillRect(-900,y0+L*.62,1800,900);if(/^(aguila|halcon)$/.test(R.bird))for(const t of[.28,.42,.54])line(x,[[-400,y0+L*t],[400,y0+L*t]],R.plumeColor,9);if(/loro|guacamaya/.test(R.bird)){x.fillStyle=R.bellyColor;x.fillRect(-900,y0+L*.62,1800,L*.12)}},.6);pl(X,'cola_c',c);pl(X,'cola_d',tone(c,.86));
 for(let i=0;i<n;i++){const a=(i-(n-1)/2)/((n-1)/2),q=a*op,u=norm([Math.sin(q),d[1]*Math.cos(q),d[2]*Math.cos(q)-Math.abs(a)*.03]),l=L*(/loro|guacamaya/.test(R.bird)?1-Math.abs(a)*.42:1-Math.abs(a)*.12),p=add(C[0],[a*17,0,-(2-Math.abs(a)*2)*2.4]),s0=norm(cross(u,nn));
  g.blade([[0,.34],[.2,.7],[.45,.94],[.7,1],[.92,.78],[1,.14]].map(([t,k])=>({p:add(p,mul(u,l*t)),w:(/loro|guacamaya/.test(R.bird)?17:25)*k,t:3-t*1.6})),(v,i2)=>T.hold(Math.min(1,[0,.2,.45,.7,.92,1][i2]*l/L)),'cola_a',{side:s0})}
 for(let r=0;r<2;r++)for(let i=0;i<5;i++){const a=(i-2)/2,u=norm([Math.sin(a*op*.9),d[1],d[2]]);leaf(g,add(C[0],[a*20,-4-r*6,-8-r*5]),u,nn,L*(r?.26:.42),20,(v,k)=>T.hold(k/4*(r?.26:.42)),i%2?'cola_c':'cola_d')}
 g.inkW=g.P.map(()=>.7);put(g)}
// drawn on the skin: small feathers over the body, a pale chest
const mark=(x,a,b,w,c)=>line(x,[[a-w,b],[a-w*.5,b+w*.8],[a,b+w*1.05],[a+w*.5,b+w*.8],[a+w,b]],c,2.3);
export function plumage(X,x,k){const{s,B,Y}=X,R=s.race,T=B.D.torso,c=shadow(s.skin);for(let y=Y[0]-40;y<1330;y+=26)for(let a=-420;a<430;a+=30)mark(x,a+((y-Y[0])/26%2?15:0),y,9,c)}
// the legs of the elnae belong to the bird from the hip down: same shading as skin, in the colour of the plumage, over an uneven edge
export function legPlumes(X,x,k,skin){const{s,B}=X;if(s.race.type!='elnae')return;const T=B.D.torso,y0=lerp(T[5][0],T[6][0],.30),c=hue(s),d=shadow(c);x.save();x.beginPath();x.moveTo(-460,1500);for(let i=-23;i<24;i++)x.lineTo(i*20,y0+(i%2?15:-11));x.lineTo(460,1500);x.closePath();x.clip();skin(c);for(let y=y0+16,r=0;y<1330;y+=26,r++)for(let a=-420;a<430;a+=30)mark(x,a+(r%2?15:0),y,9,d);x.restore()}
export function chest(X,x,k){const{s,B}=X,R=s.race;if(k!='f')return;const T=B.D.torso,c=R.bellyColor,w=[[270,60],[T[1][0]-20,T[1][1]*.70],[T[2][0],T[2][1]*.74],[T[4][0],T[4][1]*.62],[T[5][0],T[5][1]*.5],[T[6][0]+20,T[6][1]*.2]],L=[],Q=[];for(const[y,a]of w){L.push([-a,y]);Q.unshift([a,y])}poly(x,[...L,...Q],c);const d=shadow(c);for(let y=300;y<w.at(-1)[0]-20;y+=26){let i=0;while(i<w.length-2&&y>w[i+1][0])i++;const h=lerp(w[i][1],w[i+1][1],clamp((y-w[i][0])/(w[i+1][0]-w[i][0])))-12;for(let a=-120;a<130;a+=26){const p=a+((y-300)/26%2?13:0);if(Math.abs(p)<h)mark(x,p,y,8,d)}}}
export function armPlumes(X,x){const{s,B}=X,A=B.D.arm,c=shadow(s.skin);mir(x,()=>{for(let t=.1;t<4.7;t+=.26){const i=Math.floor(t),u=t-i,r=A[i].map((v,k)=>v==null?v:lerp(v,A[i+1][k],u));for(const q of[.18,.44,.70])mark(x,lerp(r[0],r[2],q+(Math.round(t/.26)%2)*.12),lerp(r[1],r[3],q),8,c)}})}
