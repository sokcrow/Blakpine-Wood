// birdhead.js — skull, beak, neck and plumage of each kind of bird. Skull and neck are one surface from the crown to the shoulders:
// a point on it is (y, u): y down the sheet and u around it, 0 front, 3 side, 6 nape. Colours are zones drawn in those same coordinates,
// so the paint and every feather that grows there always agree.
import {clamp,lerp,add,sub,mul,norm,smooth} from './mesh.js';
import {Shape} from './kit.js';
import * as D from './paint.js';
const{poly,line,fillAll,shadow,tone,INK}=D,both=f=>{f(1);f(-1)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// profiles: [y, half width, front, back] from the crown to the base of the neck
const FORM={
 cuervo:[[88,22,16,-40],[97,48,42,-62],[112,67,66,-80],[132,77,79,-90],[153,79,85,-95],[174,79,85,-96],[195,76,74,-95],[213,72,55,-92],[233,72,47,-89],[257,78,48,-88],[285,85,52,-87],[307,77,50,-78]],
 rapaz:[[90,24,-4,-58],[98,50,26,-78],[114,68,54,-93],[134,79,75,-101],[153,82,84,-104],[173,81,87,-104],[194,79,80,-103],[212,77,58,-100],[232,77,46,-97],[256,81,45,-94],[284,86,50,-90],[306,78,50,-80]],
 redonda:[[84,22,20,-32],[93,47,44,-54],[109,66,64,-73],[131,76,77,-84],[153,78,82,-88],[175,77,82,-89],[196,74,72,-88],[214,69,53,-86],[234,68,43,-85],[258,73,44,-85],[285,82,50,-85],[307,75,50,-77]],
 loro:[[84,26,28,-40],[93,52,54,-62],[109,69,73,-79],[131,78,86,-90],[153,81,92,-95],[175,81,93,-98],[198,79,86,-98],[219,75,62,-96],[240,75,48,-94],[262,80,47,-92],[286,86,51,-89],[308,77,50,-79]],
 larga:[[88,20,18,-36],[97,42,42,-56],[113,57,62,-72],[134,66,75,-82],[153,69,80,-86],[173,68,80,-86],[194,63,66,-81],[212,54,46,-70],[234,47,33,-60],[262,48,33,-60],[288,60,41,-66],[308,64,43,-68]],
 pato:[[84,20,18,-32],[93,44,44,-54],[109,60,63,-71],[131,69,76,-83],[153,72,82,-88],[175,72,82,-90],[196,68,70,-88],[214,60,48,-80],[236,53,35,-69],[260,54,35,-66],[287,68,44,-72],[308,68,44,-72]]};
const XK=[0,.50,.90,1,.86,.52,0],ZN=[1,.80,.30,-.12,-.55,-.88,-1];
// up/low: the two halves of the beak, [y, distance from the face, half width, half thickness] · gape: how far its corner runs under the eye
// neck: [px it lifts the head, girth, how far forward] · eye: [size, ring of skin, how stern] · shag: how ruffled the plumage is
// tail: [length, how far it opens, feathers] · colours: plumage, crown, face and chest, wing tips, beak, cere, legs, eye
export const BIRDS={
 aguila:{n:'águila',form:'rapaz',up:[[173,-8,25,26],[172,16,23,25],[177,42,17,21],[193,63,10,13],[226,67,1,2]],low:[[202,-8,19,9],[204,22,14,8],[208,42,6,4]],cera:.42,gape:1.5,eye:[19,'#3b2a22',.55],brow:'#ead9b8',shag:1,neck:[8,1.06,16],crest:'ninguna',tail:[330,.62,7],c:['#8a5433','#a5683a','#e6d5b8','#3b2a2a','#6a6c74','#e8c650','#dcb04c','#eeaa28']},
 aguila_calva:{n:'águila calva',form:'rapaz',up:[[171,-8,27,28],[169,20,25,27],[175,50,18,23],[193,74,11,14],[222,78,1,2]],low:[[203,-8,20,9],[205,26,15,8],[209,50,6,4]],cera:.36,gape:1.6,eye:[19,'#4a3a2a',.6],brow:'#ffffff',shag:.8,neck:[8,1.06,16],crest:'ninguna',tail:[330,.62,7],c:['#54382c','#f4f1ea','#f4f1ea','#35241f','#e9ad35','#f0bd45','#e9b23c','#f2c22e']},
 halcon:{n:'halcón',form:'rapaz',up:[[176,-8,21,21],[175,12,19,20],[180,33,13,16],[194,48,7,10],[212,50,1,1.6]],low:[[201,-8,17,8],[203,16,12,7],[206,34,5,3]],cera:.5,gape:1.2,eye:[20,'#e3b84a',.35],brow:'#3c4657',shag:.45,neck:[0,1,14],crest:'ninguna',tail:[350,.42,7],c:['#5b6a7e','#3c4657','#f1e8d8','#2b313d','#4a4d57','#e3b84a','#dcb04c','#5a3a22']},
 gorrion:{n:'gorrión',form:'redonda',up:[[180,-8,20,18],[184,16,14,14],[193,38,6,7],[199,50,1,1.4]],low:[[200,-8,18,11],[202,14,13,9],[201,38,3,2.5]],cera:0,gape:.85,lip:'#a98a6e',eye:[17,'#4a423e',.3],brow:0,shag:.15,neck:[0,1,8],crest:'ninguna',tail:[270,.34,7],c:['#a9713f','#8f918f','#e4dcc9','#4a3426','#77716d','#77716d','#c08a6a','#4a3226']},
 paloma:{n:'paloma',form:'redonda',up:[[185,-8,14,14],[189,18,11,12],[198,42,7,9],[216,58,1,1.6]],low:[[201,-8,14,8],[205,18,9,7],[211,40,3,2.5]],cera:0,gape:.8,lip:'#c79f9b',eye:[20,'#c9a39b',0],brow:0,shag:.1,neck:[0,.94,8],crest:'ninguna',tail:[290,.50,7],c:['#93a3b2','#73879a','#4d9a7c','#474d5c','#6d6c78','#f1e9e2','#cd6a6c','#ee8a22']},
 guacamaya:{n:'guacamaya',form:'loro',up:[[164,-10,25,31],[161,18,24,32],[173,48,19,26],[200,64,11,16],[234,57,1,2]],low:[[208,-8,23,18],[211,18,20,16],[208,41,9,6]],cera:.2,gape:0,eye:[17,'#d9cfc6',.12],brow:0,shag:.7,neck:[0,1.02,8],crest:'ninguna',tail:[520,.18,7],lowc:'#34333a',tip:'#34333a',c:['#d2342b','#de4030','#f2c230','#2b62ad','#e9dcc3','#efe6de','#6f6a68','#ecd968']},
 loro:{n:'loro',form:'loro',up:[[167,-10,22,27],[165,14,21,27],[175,38,17,22],[198,52,10,14],[226,47,1,2]],low:[[206,-8,20,15],[208,16,18,13],[206,34,8,5]],cera:.22,gape:0,eye:[18,'#f0ebe4',0],brow:0,shag:.6,neck:[0,1.02,8],crest:'ninguna',tail:[360,.22,7],lowc:'#6b655e',tip:'#5d5752',c:['#4b9a3c','#58aa42','#a8c04c','#27704a','#a59a85','#d9ccc6','#8b8580','#ef9a22']},
 tucan:{n:'tucán',form:'loro',up:[[166,-10,25,28],[166,46,22,28],[174,102,17,23],[192,148,10,15],[216,170,1,1.6]],low:[[205,-8,21,14],[208,46,18,13],[212,102,12,10],[217,150,2,2]],cera:.08,gape:0,eye:[17,'#5fb3d8',0],brow:0,shag:.3,neck:[0,1,8],crest:'ninguna',tail:[330,.30,7],tip:'#2b2627',c:['#2b2a33','#2b2a33','#f7e9b8','#1c1b22','#ef8f2f','#c9d65a','#5f7fae','#4a3428']},
 ciguena:{n:'cigüeña',form:'larga',up:[[180,-8,20,18],[196,42,13,13],[220,104,7,8],[246,164,1,1.5]],low:[[198,-8,14,10],[212,42,10,8],[232,102,5,5],[247,154,1,1.2]],cera:0,gape:.8,eye:[16,'#3a3230',.15],brow:0,shag:.35,neck:[104,.70,24],crest:'ninguna',tail:[250,.44,7],c:['#f3efe7','#f3efe7','#fbf8f2','#2a2a31','#dd5238','#dd5238','#d9593c','#a9793c']},
 garza:{n:'garza',form:'larga',up:[[180,-8,13,14],[187,44,9,10],[199,102,5,6],[210,152,1,1.3]],low:[[197,-8,12,8],[202,44,8,6],[207,102,4,4],[211,142,1,1.1]],cera:0,gape:.9,eye:[16,'#d9b75a',.25],brow:0,shag:.4,neck:[128,.62,30],crest:'penacho',tail:[240,.36,7],c:['#8a9bb0','#2f3646','#eef0f0','#3a4354','#e0a63a','#d9b75a','#a79a62','#f0cf4a']},
 pato:{n:'pato',form:'pato',up:[[180,-10,27,22],[192,22,22,15],[206,54,25,9],[214,78,24,6],[217,92,13,4]],low:[[203,-8,24,8],[209,24,19,6],[216,56,21,4],[219,78,17,3]],cera:0,gape:0,eye:[15,'#14402f',0],brow:0,shag:0,neck:[40,.84,14],crest:'ninguna',tail:[210,.50,7],nail:'#4b423f',c:['#8d5b42','#1f7a55','#8d5b42','#3c4c7c','#e8b83c','#e8b83c','#e58a34','#3b2620']},
 buitre:{n:'buitre',form:'larga',up:[[177,-8,20,21],[175,24,18,20],[180,50,13,17],[195,68,8,11],[218,70,1,1.6]],low:[[201,-8,16,8],[204,26,13,7],[207,48,5,3]],cera:.42,gape:1.1,eye:[16,'#a5655c',.5],brow:'#b87a70',bare:1,shag:0,neck:[34,.62,44],crest:'ninguna',tail:[290,.55,7],c:['#57443e','#cf9486','#efe6da','#2c2424','#6a5f5a','#c9aaa0','#9b8f86','#e2a13a']},
 gallo:{n:'gallo',form:'redonda',up:[[182,-8,15,16],[182,14,12,14],[190,33,7,9],[205,41,1,1.4]],low:[[200,-8,13,7],[202,14,9,6],[205,30,3,2.5]],cera:0,gape:.8,eye:[18,'#c8392f',.25],brow:0,shag:.8,neck:[14,1.02,6],crest:'peine',tail:[420,.34,7],c:['#b0562b','#d98f35','#e0a040','#26433f','#d8b25a','#c8392f','#d8b25a','#e88a2a']},
 cuervo:{n:'cuervo',form:'cuervo',up:[[173,-8,21,25],[169,22,19,25],[173,50,15,21],[187,77,8,13],[208,92,1,1.6]],low:[[202,-8,18,10],[204,24,14,10],[208,54,8,7],[211,80,2,2]],cera:0,gape:1.0,lip:'#5a586a',bristle:.60,eye:[18,'#5c5a74',.35],brow:0,shag:1,neck:[0,1,14],crest:'ninguna',tail:[330,.46,7],c:['#3b3a52','#33324a','#4a4968','#242333','#45444f','#5a586a','#45434f','#d9a441']}};
// the raven belongs to the kenku alone, and they are nothing else
export const BIRD_LIST=Object.keys(BIRDS).filter(k=>k!='cuervo'),kindOf=(type,b)=>type=='kenku'?'cuervo':BIRD_LIST.includes(b)?b:BIRD_LIST[0];
// the surface
const at=(b,y)=>{const R=FORM[b.form];let i=0;while(i<R.length-2&&y>R[i+1][0])i++;const t=clamp((y-R[i][0])/(R[i+1][0]-R[i][0]));return R[i].map((v,k)=>k?lerp(v,R[i+1][k],t):y)};
const surf=(b,y,u)=>{const[,w,f,k]=at(b,y),i=Math.min(5,Math.max(0,Math.floor(u))),t=clamp(u-i,0,1),c=(f+k)/2,h=(f-k)/2;return[w*lerp(XK[i],XK[i+1],t),y,c+h*lerp(ZN[i],ZN[i+1],t)]};
const nor=(b,y,u)=>{const a=sub(surf(b,y,Math.min(6,u+.3)),surf(b,y,Math.max(0,u-.3))),v=sub(surf(b,Math.min(306,y+8),u),surf(b,Math.max(88,y-8),u));let n=norm(cross(a,v));if(n[0]*surf(b,y,u)[0]+n[2]*(surf(b,y,u)[2]-(at(b,y)[2]+at(b,y)[3])/2)<0)n=mul(n,-1);return n};
// where the eye lies: E centre, U towards the beak, V down, N out
const EYES={};export const eyeOf=k=>EYES[k]||=(()=>{const b=BIRDS[k],y=b.form=='loro'||b.form=='pato'||b.form=='redonda'?150:153,E=surf(b,y,1.5),a=surf(b,y,1),c=surf(b,y,2),U=norm(sub(a,c)),v=sub(surf(b,y+18,1.5),surf(b,y-18,1.5)),q=dot(v,U),V=norm(sub(v,mul(U,q)));let N=cross(V,U);if(N[0]<0)N=mul(N,-1);return{E,U,V,N}})();
// where an earring hangs on a head without ears
export const birdLobe=k=>add(surf(BIRDS[k],200,2.9),[3,0,0]);
// which colour each place has: later zones lie over earlier ones. p: [y,u] corners
const zones=(R,skin)=>{const k=R.bird,c=skin,cr=R.crownColor,bl=R.bellyColor,ce=R.cereColor,pl=R.plumeColor,z=(c,...p)=>({c,p}),down=(c,y)=>z(c,[y,-1],[y,7],[400,7],[400,-1]);
 return{aguila:[z(c,[0,-1],[0,7],[400,7],[400,-1]),z(cr,[60,-1],[60,7],[150,7],[150,3.4],[138,2],[150,.6],[166,-1]),z(bl,[214,-1],[214,.7],[232,1.3],[262,1.5],[400,1.8],[400,-1])],
 aguila_calva:[down(cr,0),down(c,300)],
 halcon:[down(bl,0),z(cr,[0,-1],[0,7],[232,7],[214,4.6],[172,3.5],[164,2.3],[204,2.2],[232,1.7],[204,1.1],[170,.8],[168,-1]),z(c,[222,7],[222,4.3],[250,3.2],[400,2.6],[400,7])],
 gorrion:[down(tone(cr,1.25),0),z(cr,[0,-1],[0,7],[210,7],[128,3.6],[124,1.6],[140,.8],[160,-1]),z('#8e4a2a',[120,1.7],[112,3],[126,5],[212,5.4],[226,3.9],[196,3.3],[158,2.4],[150,1.8]),z(bl,[176,1.0],[168,2.2],[176,3.4],[206,3.8],[232,3.2],[250,2],[240,1],[210,.7]),z(bl,[136,.7],[126,1.4],[130,2.3],[140,2.2],[140,1.4],[150,.6]),z('#2e2b2b',[148,-1],[146,.8],[140,1.3],[144,2.2],[164,2.6],[176,1.5],[186,.9],[212,.8],[250,1.0],[284,1.5],[330,.8],[400,.6],[400,-1]),z(c,[262,3],[262,7],[400,7],[400,2.6])],
 paloma:[down(cr,0),z(bl,[228,-1],[238,1],[224,2.4],[212,4],[226,7],[276,7],[262,4],[274,2.4],[270,-1]),z('#8a6f98',[262,-1],[268,2.4],[256,4],[266,7],[400,7],[400,-1])],
 guacamaya:[down(cr,0),z(c,[240,-1],[220,7],[400,7],[400,-1]),z('#ee7a2c',[160,2.7],[168,4],[196,4.2],[206,3],[190,2.5]),z(ce,[136,.8],[130,1.4],[132,2.2],[150,2.8],[178,2.75],[206,2.4],[232,1.5],[226,.8],[200,.4],[160,.4]),z(bl,[278,1.7],[272,3.5],[274,7],[318,7],[318,1.7]),z(pl,[310,1.6],[308,7],[400,7],[400,1.4])],
 loro:[down(cr,0),z('#f0c63c',[104,-1],[104,.5],[126,.95],[148,.8],[152,-1]),z('#cf3b34',[144,-1],[140,.8],[128,1.4],[128,2.1],[136,2.2],[142,1.3],[164,.8],[164,-1]),z('#edc84a',[176,1.1],[170,2.2],[180,2.9],[202,2.3],[196,1.3]),z(bl,[240,-1],[240,2],[262,2.4],[290,2],[300,-1]),z(c,[290,-1],[250,3],[230,7],[400,7],[400,-1])],
 tucan:[down(cr,0),z(bl,[176,-1],[170,1.2],[184,2.7],[226,3],[262,2.3],[288,1.2],[296,-1]),z('#c8392f',[288,-1],[280,1.3],[288,1.9],[312,1.2],[318,-1]),z('#5fb3d8',[134,1.0],[130,1.6],[138,2.2],[158,2.25],[172,1.7],[168,1.05])],
 ciguena:[down(bl,0),z('#3a3230',[142,.95],[136,1.5],[134,2.4],[144,2.2],[162,1.9],[172,1.2],[180,.75],[164,.9])],
 garza:[down(bl,0),z(cr,[128,.7],[122,1.6],[126,3],[150,5],[176,7],[120,7],[104,4],[110,1]),z(c,[212,7],[220,4.4],[250,3],[400,2.4],[400,7]),z(cr,[250,-1],[250,.35],[330,.5],[400,.3],[400,-1])],
 pato:[down(cr,0),down('#efe9dc',268),down(c,286)],
 buitre:[down(cr,0),down(bl,300)],
 cuervo:[down(cr,0),z(bl,[212,-1],[206,.9],[222,1.7],[262,1.9],[306,1.4],[312,-1]),down(c,300)],
 gallo:[down(cr,0),z(ce,[136,.7],[126,1.4],[132,2.4],[158,2.7],[190,2.3],[210,1.4],[218,.5],[222,-1],[150,-1]),down(bl,262)]}[k]};
const inside=(P,y,u)=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const[a,b]=P[i],[c,d]=P[j];if((b>u)!=(d>u)&&y<(c-a)*(u-b)/(d-b)+a)r=!r}return r};
const hash=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v)};
// a pointed feather with a ridge along the middle
export const plume=(g,p,d,n,l,w,W,ch)=>{const s=norm(cross(d,n));g.blade([[0,.55],[.40,1],[1,.05]].map(([t,k])=>({p:add(p,mul(d,l*t)),w:Math.max(.7,w*k),t:Math.max(.7,w*.34*(1-t))})),W,ch,{side:s})};

// what is worn (or the bare skin) as something feathers can rest on. push: a point that sank into it comes out by the shortest way
const REST=/^(Ala |Cabeza|Pico|Cera|Plumas|Gola|Pecho de|Cresta|Arma|Escudo|Cola|Garras|Uñas|Pies|Cabello|Efecto)/;
export function drape(X){if(X.rest)return X.rest;const T=[];for(const p of X.parts){if(REST.test(p.name)||/bufanda|gargantilla|medallon|collar_|corbata|aretes/i.test(p.name))continue;const top=p.name=='Cuerpo'?314:262;for(const F of p.F){const q=F.f.map(i=>p.px[i]);if(q.some(v=>v[1]<top||v[1]>640||Math.abs(v[0])>210))continue;for(const[a,b,c]of[[0,1,2],[0,2,3]])if(q[c])T.push({q:[q[a],q[b],q[c]],i:[F.f[a],F.f[b],F.f[c]],p})}}
 // span of what lies along one axis through (u,v)
 const span=(a,b,k,u,v)=>{let lo=1e9,hi=-1e9,t=null;for(const f of T){const[A,B,C]=f.q;if(Math.min(A[a],B[a],C[a])>u||Math.max(A[a],B[a],C[a])<u||Math.min(A[b],B[b],C[b])>v||Math.max(A[b],B[b],C[b])<v)continue;const d=(B[b]-C[b])*(A[a]-C[a])+(C[a]-B[a])*(A[b]-C[b]);if(Math.abs(d)<1e-6)continue;const s=((B[b]-C[b])*(u-C[a])+(C[a]-B[a])*(v-C[b]))/d,r=((C[b]-A[b])*(u-C[a])+(A[a]-C[a])*(v-C[b]))/d,w=1-s-r;if(s<-1e-6||r<-1e-6||w<-1e-6)continue;const h=s*A[k]+r*B[k]+w*C[k];if(h<lo){lo=h;t=f}if(h>hi)hi=h}return hi<lo?null:[lo,hi,t]};
 const near=(f,q)=>{let b=0,m=1e9;f.q.forEach((v,i)=>{const d=Math.hypot(...sub(v,q));if(d<m){m=d;b=i}});return f.p.W[f.i[b]]};
 return X.rest={push(q,l){const y=span(0,2,1,q[0],q[2]),z=span(0,1,2,q[0],q[1]);let W=null,best=1e9,o=q;if(y&&q[1]>y[0]-l){best=q[1]-y[0]+l;o=[q[0],y[0]-l,q[2]];W=near(y[2],o)}
  if(z){if(q[2]>z[1]+l||q[2]<z[0]-l)return{q,W:null};const f=z[1]+l-q[2],b=q[2]-z[0]+l;if(f<best){best=f;o=[q[0],q[1],z[1]+l]}if(b<best){best=b;o=[q[0],q[1],z[0]-l]}}else if(!y)return{q,W:null};return{q:o,W}}}}
// a feather laid over it: it leaves p along d and follows whatever it meets. W0: bones at the root, W1: at the tip
export const laid=(X,g,p,d,n,l,w,W0,W1,ch,lift=5)=>{const R=drape(X),K=[0,.30,.62,1],p0=R.push(p,lift*.6).q,Q=[p0],Ws=[W0];let q=p0,v=norm(d);for(let i=1;i<4;i++){const s=l*(K[i]-K[i-1]);let h=R.push(add(q,mul(v,s)),lift+(i<3?2:0));const u=norm(sub(h.q,q));h=R.push(add(q,mul(u,s)),lift+(i<3?2:0));v=norm(add(mul(v,.35),mul(norm(sub(h.q,q)),.65)));q=h.q;Q.push(q);Ws.push(i<2?W0:h.W||W1)}
 // no stretch between two points may dip under the cloth either
 for(let k=0;k<3;k++)for(let i=0;i<3;i++)for(const t of[.33,.67]){const c=add(mul(Q[i],1-t),mul(Q[i+1],t)),e=sub(R.push(c,lift*.8).q,c);if(Math.hypot(...e)>.3){Q[i]=add(Q[i],mul(e,.6));Q[i+1]=add(Q[i+1],mul(e,.6))}}
 g.blade(Q.map((p,i)=>{const a=norm(sub(Q[Math.min(3,i+1)],Q[Math.max(0,i-1)]));let s=cross(a,n);if(Math.hypot(...s)<.2)s=cross(a,[0,-1,.2]);return{p,w:Math.max(.7,w*[.6,1,.86,.05][i]),t:Math.max(.7,w*[.26,.26,.18,.03][i]),s:norm(s)}}),(p,i)=>Ws[i],ch)};
export function birdHead(X){const{s,B,paint,put,parts}=X,R=s.race,b=BIRDS[R.bird],HP=B.hp,hk=B.spec.head,she=B.fem,kid=/^(nino|adolescente)/.test(s.body.build),fw=B.fw*(she?.94:1),cr=R.crownColor,body=/^(aviano|kenku)$/.test(R.type);
 const P=([x,y,z])=>HP([x*fw,y,z]),SP=(y,u,m=1,o=0)=>{const p=surf(b,y,u),q=add(p,mul(nor(b,y,u),o));return P([m*q[0],q[1],q[2]])},Wy=y=>{const t=smooth(212,262,y),q=smooth(262,310,y);return t<=0?{Head:1}:q<=0?{Head:1-t*.55,Neck:t*.55}:{Head:.45*(1-q),Neck:lerp(.55,.5,q),Chest:.5*q}};
 B.joints.Jaw=HP([0,196,44]);
 const Z=zones(R,s.skin).map(q=>({...q})),col=(y,u)=>{let c=Z[0].c;for(const q of Z)if(inside(q.p,y,u))c=q.c;return c};
 // ---- skull and neck
 const form=FORM[b.form].slice(0,body?undefined:9),g=new Shape('Cabeza de ave',{layer:body&&s.top.type=='ninguno'?6:9,mat:'escama',sides:true}),E=eyeOf(R.bird),half=form.map(([y])=>[0,1,2,3,4,5,6].map(u=>{const p=surf(b,y,u);if(y>125&&y<182&&(u==1||u==2)){const d=dot(sub(p,E.E),E.N);return sub(p,mul(E.N,d))}return p})),full=h=>[...h,...h.slice(1,6).reverse().map(([x,y,z])=>[-x,y,z])];
 const rows=half.map((h,i)=>g.ring(full(h).map(P),Wy(form[i][0])));if(body){const[w,f,k]=B.D.neck,iz=z=>(z-(1-hk)*10)/hk,o=[0,1,2,3,4,5,6].map(u=>[w*1.0/hk/fw*XK[u],324,lerp(iz(f),iz(k),(1-ZN[u])/2)]);rows.push(g.ring(full(o).map(P),{Neck:.4,Chest:.6}))}
 const lid=(r,dy,back)=>{const Q=r.map(i=>g.px[i]),C=[0,1,2].map(a=>Q.reduce((t,p)=>t+p[a],0)/Q.length);g.cap12(r,[0,3,6,9].map(i=>Q[i].map((v,a)=>lerp(C[a],v,.5)+(a==1?dy:0))),g.W[r[0]],'cabeza_a');if(back)for(const F of g.F.slice(-9)){F.f.reverse();F.uv.reverse()}};
 g.solid(()=>{g.loft(rows,'cabeza_a');lid(rows[0],-4*hk,false);lid(rows.at(-1),3,true)});
 // the zones, with the teeth of the feathers along their edges, then a slight change of tone on every facet
 const teeth=p=>{const o=[];p.forEach((a,i)=>{const q=p[(i+1)%p.length],l=Math.hypot(a[0]-q[0],(a[1]-q[1])*42),n=Math.max(1,Math.min(26,Math.round(l/9)));for(let j=0;j<n;j++){const t=j/n,k=j%2?1:-1,h=a[0]<330&&q[0]<330&&!b.bare?hash(i*7+j,3)*5+2.5:0,dx=(q[1]-a[1])*42/(l||1);o.push([lerp(a[0],q[0],t)+(j?k*h*(.35+.65*Math.abs(dx)):0),lerp(a[1],q[1],t)+(j?k*h*.55*(1-Math.abs(dx))/42:0)])}});return o};
 const TZ=Z.map((q,i)=>i?teeth(q.p):null);
 paint('cabeza_a',(x,k)=>{fillAll(x,Z[0].c);const pt=(y,u,m)=>{const p=SP(clamp(y,84,340),clamp(k=='f'?Math.min(3,u):k=='b'?Math.max(3,u):u,0,6),m);return k=='s'?[-p[2],p[1]+(y<84?-30:y>340?60:0)]:[p[0],p[1]+(y<84?-30:y>340?60:0)]};
  Z.forEach((q,i)=>{if(i)for(const m of k=='s'?[1]:[1,-1]){const L=TZ[i].map(([y,u])=>pt(y,u,m));if(k!='s'&&TZ[i].every(([,u])=>k=='f'?u>=3:u<=3))continue;poly(x,L,q.c)}});
  if(R.bird=='guacamaya'&&k!='b')for(const m of k=='s'?[1]:[1,-1])for(const[y,a,n]of[[148,.75,3],[157,.72,3],[182,1.0,7],[191,.95,7],[200,.95,6]])for(let i=0;i<n;i++){const u=a+i*.22;line(x,[pt(y+i*1.4-(y>170?i*2.6:0),u,m),pt(y+i*1.4+1-(y>170?i*2.6:0),u+.11,m)],cr,3)}
  if(b.bare)for(let y=106;y<300;y+=y>200?12:22)for(const m of k=='s'?[1]:[1,-1])line(x,[0,1,2,3,4,5,6].filter(u=>k=='s'?u>2:k=='f'?u<=1&&y>205:u>=3).map(u=>pt(y+(u%2)*4,u,m)),shadow(cr),2.2);
  // facets: a net of uneven triangles, each a little lighter or darker
  if(!b.bare){const v=(r,i)=>{const j=hash(r*3+1,i*7+2)-.5,e=hash(r*5+3,i*11+4)-.5;return[86+r*21+j*11,i*.62+(r%2)*.31+(i>0&&i<10?e*.26:0)]};for(let r=0;r<12;r++)for(let i=-1;i<11;i++){const o=r%2,q=[[v(r,i),v(r,i+1),v(r+1,i+o)],[v(r,i+1),v(r+1,i+1+o),v(r+1,i+o)]];q.forEach((T,n)=>{const u=(T[0][1]+T[1][1]+T[2][1])/3;if(k=='f'&&u>3||k=='b'&&u<3)return;const h=hash(r*17+n,i*5+9),c=h>.5?`rgba(255,248,228,${((h-.5)*.42).toFixed(3)})`:`rgba(26,16,34,${((.5-h)*.30).toFixed(3)})`;for(const m of k=='s'?[1]:[1,-1])poly(x,T.map(([y,u])=>pt(y,u,m)),c)})}}
  if(s.face.mark=='cicatriz'&&k=='s')line(x,[pt(118,1.35,1),pt(206,1.7,1)],'#e8b0a4',4);
  const war=s.accessories.find(a=>a.type=='pintura_guerra');if(war&&k=='s')for(const q of[0,.35])poly(x,[pt(178,1.5+q,1),pt(178,1.7+q,1),pt(204,1.6+q,1),pt(204,1.5+q,1)],war.color);
  if(B.mode?.flat&&k=='s'){const e=(r,c)=>poly(x,Array.from({length:12},(_,i)=>{const t=i/12*2*Math.PI,p=P(add(E.E,add(mul(E.U,Math.cos(t)*r),mul(E.V,Math.sin(t)*r))));return[-p[2],p[1]]}),c);e(17,INK);e(14,s.face.eyeColor);e(7,INK)}},1.3);put(g);
 // ---- beak
 const MK=/^(cubrebocas|mascara_gas|mascara_ninja|respirador)$/,mk=s.accessories.find(a=>MK.test(a.type));if(mk)for(let i=parts.length-1;i>=0;i--)if(MK.test(parts[i].name.replace(/(\d+| correa)$/,'')))parts.splice(i,1);
 const bc=mk?mk.color:R.beakColor,q=(she?.92:1)*(kid?.80:1),z0=at(b,180)[2],bp=([y,z,w,t])=>({p:P([0,186+(y-186)*q,z0+z*q]),w:w*q*hk*fw,t:t*q*hk}),zmax=b.up.at(-1)[1];
 paint('pico',(x,k)=>{fillAll(x,bc);if(k=='s'){const e=P([0,0,z0+zmax*q])[2],l=zmax*q*hk;if(mk)for(const y of[182,196])line(x,[[-e,y],[0,y]],shadow(bc),2.4);else{if(b.tip){const a=e-l*(R.bird=='tucan'?.17:.30),y=P([0,R.bird=='tucan'?0:198,0])[1];R.bird=='tucan'?poly(x,[[-a,0],[-a-6,190],[-a+4,400],[-a-400,400],[-a-400,0]],b.tip):poly(x,[[-e-60,y+2],[-e+l*.2,y],[-e+l*.45,y+7],[-e+l*.6,y-26],[-e+l*.86,y-52],[-e+l*1.3,y-40],[-e+l*1.3,400],[-e-60,400]],b.tip)}
   const o=b.up.slice(0,4).map(([y,z,,t])=>{const p=P([0,186+(y-186)*q-t*q*.45,z0+z*q]);return[-p[2],p[1]]});line(x,o,'rgba(255,255,255,.30)',4)}}},1.3);
 X.flat('pico_b',mk?bc:b.lowc||tone(bc,.86),.35);X.flat('cera',mk?bc:R.cereColor,.35);X.flat('boca','#8d3b3d',.3);X.flat('narina',INK,.3);
 const up=new Shape('Pico',{layer:10,mat:'escama',sides:true}),lo=new Shape('Pico de abajo',{layer:9,mat:'escama',sides:true});
 up.blade(b.up.map(bp),'Head','pico',{sides:8,side:[1,0,0]});if(b.nail&&!mk){X.flat('uña_pico',b.nail,.35);const[y,z]=b.up.at(-2);up.blade([[y-3,z-8,6,4],[y-1,z+4,8,6],[y+3,z+15,5,4]].map(bp),'Head','uña_pico',{sides:6,side:[1,0,0]})}
 lo.blade(b.low.map(bp),'Jaw','pico_b',{sides:6,side:[1,0,0]});{const[a,c]=b.low;lo.blade([[a[0]-a[3]*.5,-14,a[2]*.6,3],[lerp(a[0],c[0],.6)-c[3]*.7,c[1]*.6,c[2]*.6,3],[c[0]-c[3]*.6,c[1]*1.2,2,1.5]].map(bp),'Jaw','boca',{side:[1,0,0]})}put(up);put(lo);
 // cere, nostrils and the corner of the beak that runs back under the eye
 {const e=new Shape('Cera',{layer:11,mat:'escama',sides:true}),U=t=>{const L=t*zmax;let i=0;while(i<b.up.length-2&&L>b.up[i+1][1])i++;const a=b.up[i],c=b.up[i+1],f=clamp((L-a[1])/(c[1]-a[1]));return a.map((v,j)=>lerp(v,c[j],f))},cz=b.cera;
  if(cz){const a=U(-1),m=U(cz*.55),n=U(cz);e.blade([[a[0],-12,a[2]*1.10,a[3]*1.08],[m[0]-1,m[1],m[2]*1.13,m[3]*1.09],[n[0],n[1],n[2]*1.04,n[3]*1.03]].map(bp),'Head','cera',{sides:8,side:[1,0,0]})}
  if(R.bird=='paloma'&&!mk)both(m=>e.blade([[180,-8,5,5],[178,2,9,8],[181,14,8,7],[186,22,3,3]].map(([y,z,w,t])=>({p:P([m*6.5*q,186+(y-186)*q,z0+z*q]),w:w*q*hk,t:t*q*hk})),'Head','cera',{sides:6,side:[1,0,0]}));
  if(!mk)both(m=>{const t=cz?cz*.62:R.bird=='paloma'?.62:R.bird=='pato'?.42:.22,a=U(t),f=bp(a),x=m*f.w*.90;e.blade([[-6,1],[0,3.2],[6,1]].map(([d,r])=>({p:add(f.p,[x,-f.t*.42+d*(b.form=='larga'?.35:-.1),d]),w:r,t:2.4})),'Head','narina',{side:[0,1,0]})});
  if(b.gape&&!mk){const lip=cz?'cera':'pico_l';if(!cz)X.flat('pico_l',b.lip||tone(bc,.94),.35);both(m=>{const kl=cz?1:.68,y0=lerp(b.up[0][0],b.low[0][0],.62)+3,i=[m*b.low[0][2]*.92*q,y0,z0+10*q],Q=[0,.35,.7,1].map(t=>{const u=lerp(.42,b.gape,t),y=y0+1+Math.sin(t*3)*3-t*3,p=add(surf(b,y,u),mul(nor(b,y,u),3.2));return[m*p[0],p[1],p[2]]}),L=[i,...Q];
   e.blade(L.map((p,j)=>({p:P(add(p,[0,(-3.2+j*.3)*kl,0])),w:[4,5,4.6,4,1.4][j]*hk*kl,t:[4,4.4,4,3.4,1.4][j]*hk})),'Head',lip,{side:[0,1,0],sides:4});e.blade(L.map((p,j)=>({p:P(add(p,[0,(4-j*.4)*kl,0])),w:[3.4,4,3.8,3.2,1][j]*hk*kl,t:[3.6,4,3.6,3,1.2][j]*hk})),(v,j)=>({Head:[.35,.45,.6,.8,1][j],Jaw:[.65,.55,.4,.2,0][j]}),lip,{side:[0,1,0],sides:4});
   e.blade(L.map((p,j)=>({p:P(add(p,[m*.8,.6,.8])),w:1.2,t:[4.2,4.8,4.4,3.8,1.6][j]*hk})),'Head','narina',{side:[0,1,0],sides:4})})}
  put(e)}
 // ---- feathers: each takes the colour of the place where it grows
 const f=new Shape('Plumas de la cabeza',{layer:12,mat:'tela'}),h=new Shape('Gola de plumas',{layer:body&&s.top.type=='ninguno'?7:12.5,mat:'tela'}),used=new Map(),ch=(c,i)=>{const t=[1,.88,1.10][i%3],k=c+t;if(!used.has(k)){used.set(k,'pluma_'+used.size);X.flat(used.get(k),tone(c,t),.25)}return used.get(k)},k0=(she?.90:1)*(kid?.92:1);
 const leafAt=(g,y,u,m,l,w,back,out,i,yc=y,clear)=>{const p=surf(b,y,u),n=nor(b,y,u),t=norm(sub(surf(b,y,Math.min(6,u+.4)),surf(b,y,Math.max(0,u-.4)))),v=norm(sub(surf(b,Math.min(306,y+10),u),surf(b,y-10,u))),d=norm(add(add(mul(t,back*(u>5.6?0:1)),mul(v,1)),mul(n,out))),M=a=>[m*a[0],a[1],a[2]];
  // the bib lies over whatever is worn on the chest
  if(clear){const a=P(M(p)),L=l*hk*k0;for(let t=0;t<9;t++){const e=add(a,mul(M(d),L));if(e[2]>X.zAt(clamp(e[1],X.Y[0],X.Y[6]),2)+16-Math.abs(e[0])*.12)break;const q=norm(add(d,[0,0,.12]));for(let j=0;j<3;j++)d[j]=q[j]}}
  plume(g,P(M(sub(p,mul(n,1.5)))),M(d),M(n),l*hk*k0,w*hk,Wy(y+4),ch(col(yc,u),i))};
 const row=(g,y,u0,u1,n,l,w,back,out,off=0,yc=y)=>{for(let i=0;i<n;i++){const u=lerp(u0,u1,n>1?(i+off)/(n-1+off*2||1):0),z=hash(y,i);for(const m of u<.05||u>5.95?[1]:[1,-1])leafAt(g,y+z*4,u,m,l*(.84+z*.32),w*(.9+z*.2),back,out,i+(y/10|0),yc)}};
 const sh=b.shag,cs=R.crest;
 if(!b.bare){
  if(sh>.25){row(f,106,3.2,6,4,30+sh*22,11,.9,.10+sh*.16);row(f,126,3.0,6,5,34+sh*24,12,.8,.10+sh*.16,.5);row(f,150,3.2,6,5,38+sh*24,13,.7,.10+sh*.18);row(f,174,3.0,6,6,40+sh*24,13,.55,.10+sh*.18,.5);row(f,198,2.7,6,6,42+sh*22,14,.4,.10+sh*.18)}
  if(sh>.6)row(f,98,.9,2.6,3,30,10,1.4,.14);
  if(sh>.05){row(h,222,sh>.25?1.6:2.4,6,sh>.25?7:5,42,14,.22,.12+sh*.14,.5);row(h,242,.35,6,9,44,14,.12,.14+sh*.12)}
 }
 // stiff bristles that lie over the root of a crow's beak
 if(b.bristle&&!mk){const z1=zmax*b.bristle*.62,top=z=>{let i=0;while(i<b.up.length-2&&z>b.up[i+1][1])i++;const a=b.up[i],c=b.up[i+1],t=clamp((z-a[1])/(c[1]-a[1]));return[lerp(a[0],c[0],t),lerp(a[2],c[2],t),lerp(a[3],c[3],t)]};for(const[a,l,z]of[[0,1,-13],[.55,.94,-14],[1.05,.80,-13],[1.5,.62,-10]])for(const m of a?[1,-1]:[1]){const at2=(t,o)=>{const zz=lerp(z,z1*l,t),[y,w,h]=top(Math.max(-8,zz)),k=1.10+o;return P([m*Math.sin(a)*w*k*q,186+(y-Math.cos(a)*h*k-186)*q,z0+zz*q])},n=[m*Math.sin(a),-Math.cos(a),.2];f.blade([[0,8,.02],[.45,8.5,.12],[1,.9,.02]].map(([t,w,o])=>({p:at2(t,o),w:w*hk*q,t:Math.max(.8,2.6*(1-t))})),'Head',ch(cr,a>1?1:a?2:0),{side:norm([Math.cos(a),m*Math.sin(a),0])})}}
 if(cs=='plumas'){for(const[y,u,l]of[[92,3,50],[98,4,64],[110,5,70],[104,6,76],[124,5.4,72],[134,6,74]])for(const m of u==6?[1]:[1,-1])leafAt(f,y,u,m,l,12,.9,.55,y)}
 else if(cs=='nuca'){row(f,140,4,6,4,58,13,.5,.42);row(f,166,4,6,4,60,13,.4,.40,.5)}
 else if(cs=='penacho'){X.flat('copa_2',tone(cr,.9),.25);for(const[x,l,y]of[[-9,176,112],[9,160,110],[0,120,104]])f.blade([[0,3],[.25,6],[.6,5],[1,.8]].map(([t,w])=>({p:P([x*(1+t),y+t*t*l*.42,-44-l*t]),w,t:w*.4})),'Head','copa_2',{side:[1,0,0]})}
 else if(cs=='abanico')for(let i=0;i<6;i++){const t=i/5,l=(58+26*Math.sin(t*3))*hk*k0;plume(f,P([0,94-8*Math.sin(t*3)+t*8,34-t*72]),norm([0,-1+t*.55,.18-t*1.1]),[1,0,0],l,11*hk,'Head',ch(cr,i))}
 else if(cs=='peine'){X.flat('cresta_c',R.bird=='gallo'?R.cereColor:'#c8392f',.3);const c=new Shape('Cresta de gallo',{layer:12,mat:'tela'});for(const[z,l,w]of[[56,20,12],[36,40,14],[12,54,15],[-14,50,14],[-38,36,12]])c.blade([[0,.8],[.55,1],[1,.28]].map(([t,k])=>({p:P([0,106-Math.max(0,24-Math.abs(z-6)*.5)+8-l*k0*t,z-t*8]),w:w*k*hk,t:6*(1-t*.4)*hk})),'Head','cresta_c',{side:[0,0,1],sides:6});both(m=>c.blade([[0,5],[.5,12],[1,3]].map(([t,w])=>({p:P([m*11,208+t*42*k0,z0-14-t*5]),w:w*hk,t:w*.5*hk})),'Jaw','cresta_c',{side:[0,0,1],sides:6}));put(c)}
 // the brow of a bird of prey: a ledge that starts low by the beak and shades the eye
 if(b.brow){const c=R.bird=='aguila'?b.brow:tone(R.bird=='aguila'?b.brow:cr,1.08),k=she?.8:1;X.flat('ceja',c,.3);both(m=>f.blade([[25,-3,1,1.2,1],[15,-12,5,4.4,4],[0,-19,7,5.4,5],[-18,-22,6,4.8,5],[-42,-20,1,.8,1]].map(([a,v,n,w,t])=>{const p=add(add(add(E.E,mul(E.U,a)),mul(E.V,v)),mul(E.N,n*k));return{p:P([m*p[0],p[1],p[2]]),w:w*hk*k,t:t*hk}}),'Head','ceja',{sides:6,side:[m*E.N[0],E.N[1],E.N[2]]}))}
 // ruff over the collar
 if(body){const tall=b.neck[0]>60;row(h,262,0,6,b.bare||R.bird=='pato'?0:10,46,15,.06,.20+sh*.10,.5);if(b.bare)row(h,292,0,6,11,40,17,0,1.1,.5,320);
  // the last rows open over the shoulders, the chest and the back, lying on the clothes
  else if(!s.accessories.some(a=>a.type=='bufanda'))for(const[y,n,l,w,o,yc]of[[288,9,64,19,0,R.bird=='pato'?277:300],[301,8,86,22,.5,330]])for(let i=0;i<n;i++){const u=(i+o)/(n-1+o*2)*6,z=hash(y,i),c=Math.max(0,1-u*.9),L=l*(.9+z*.2)*(1+c*.18)*(tall?.86:1)*k0*hk,q=surf(b,y,u),nn=nor(b,y,u);for(const m of u<.05||u>5.95?[1]:[1,-1]){const M=v=>[m*v[0],v[1],v[2]];laid(X,h,P(M(sub(q,mul(nn,2)))),M(norm([nn[0]*1.0,1,nn[2]*.9])),M(nn),L,w*hk,Wy(y+4),{Chest:1},ch(col(yc,u),i+(y>295?1:0)),7+(y<295?5:0))}}
  if(b.bare)row(h,300,0,6,11,44,17,0,.8,0,320)}
 h.inkW=h.P.map(()=>.7);f.inkW=f.P.map(()=>.8);if(f.F.length)put(f);if(h.F.length)put(h)}
