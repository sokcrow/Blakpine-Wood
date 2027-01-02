// fiera.js — whole animal heads read from the sheets in referencias_razas: the felinae (lynx ears, stripes, cheeks of fur)
// and the dragonborn (horns that sweep back, plates, a gem, pale jaw). Everything is written in the pixels of its sheet:
// x from the middle of the front view, Y down, z as the x of the profile (the nose is the smallest); D() takes it to the head.
import {Shape} from './kit.js';import {norm,sub,add,mul,dot,cross,lerp,clamp,smooth} from './mesh.js';import {poly,line,fillAll,tone,shadow,INK} from './paint.js';
const both=f=>{f(1);f(-1)};
// rows: [Y, nine points [x,z] from the middle of the face to the nape]
const CAT={k:.54,chin:612,z0:850,rows:[
 [206,[0,770],[25,772],[50,785],[62,810],[66,840],[62,870],[50,895],[25,908],[0,912]],
 [236,[0,712],[38,716],[82,735],[116,768],[136,815],[136,868],[106,925],[55,958],[0,966]],
 [285,[0,672],[38,676],[90,692],[142,732],[172,792],[177,872],[142,950],[72,992],[0,1002]],
 [335,[0,648],[40,653],[95,674],[150,718],[190,782],[195,874],[162,965],[80,1008],[0,1018]],
 [362,[0,638],[44,642],[92,668],[152,722],[203,780],[206,876],[170,975],[85,1014],[0,1023]],
 [386,[0,643],[38,655],[84,688],[146,734],[203,783],[206,880],[172,980],[88,1020],[0,1026]],
 [412,[0,634],[38,656],[84,694],[146,740],[200,786],[202,882],[172,980],[88,1022],[0,1028]],
 [442,[0,608],[42,620],[78,668],[142,722],[196,786],[198,886],[168,982],[88,1024],[0,1028]],
 [474,[0,584],[46,594],[86,636],[132,708],[182,785],[190,885],[165,980],[88,1020],[0,1024]],
 [502,[0,594],[54,602],[92,638],[124,708],[166,785],[180,885],[158,972],[84,1010],[0,1014]],
 [538,[0,610],[50,614],[84,642],[112,712],[150,790],[165,885],[146,962],[78,998],[0,1002]],
 [562,[0,680],[40,690],[75,710],[100,745],[128,800],[140,885],[125,950],[65,982],[0,987]],
 [602,[0,750],[30,752],[56,760],[78,785],[92,825],[96,880],[84,925],[46,948],[0,952]]],
 eye:{in:[40,402,668],out:[142,384,738],k:1.34}};
const DRAKE={k:.55,chin:590,z0:842,rows:[
 [172,[0,786],[30,788],[55,802],[70,830],[75,870],[70,910],[50,945],[25,960],[0,965]],
 [215,[0,700],[38,704],[75,725],[105,765],[125,830],[125,900],[100,965],[50,995],[0,1002]],
 [270,[0,630],[40,636],[85,660],[125,710],[150,790],[155,890],[125,975],[62,1018],[0,1026]],
 [325,[0,592],[42,600],[95,630],[145,692],[172,780],[175,890],[145,985],[70,1030],[0,1036]],
 [350,[0,581],[42,592],[92,620],[148,684],[175,772],[178,890],[148,988],[72,1032],[0,1038]],
 [366,[0,586],[38,610],[80,654],[146,706],[174,776],[178,890],[148,988],[72,1032],[0,1038]],
 [396,[0,574],[38,606],[80,654],[142,706],[170,778],[174,890],[146,985],[72,1030],[0,1036]],
 [418,[0,530],[44,550],[76,640],[132,704],[162,780],[168,890],[142,982],[70,1026],[0,1032]],
 [445,[0,497],[48,508],[76,595],[120,698],[152,780],[162,888],[138,978],[68,1022],[0,1028]],
 [480,[0,502],[60,514],[84,598],[112,692],[142,780],[156,885],[135,972],[66,1015],[0,1020]],
 [516,[0,533],[62,538],[86,598],[104,692],[130,780],[145,880],[126,958],[62,1002],[0,1007]],
 [550,[0,720],[36,724],[62,738],[80,766],[98,808],[108,880],[92,940],[48,972],[0,978]]],
 eye:{in:[40,388,640],out:[132,366,716],k:1.08}};
const surf=(d,Y,u)=>{if(u<0){const p=surf(d,Y,-u);return[-p[0],p[1],p[2]]}const R=d.rows;Y=clamp(Y,R[0][0],R.at(-1)[0]);let i=1;while(i<R.length-1&&R[i][0]<Y)i++;const a=R[i-1],b=R[i],t=(Y-a[0])/(b[0]-a[0]);u=Math.min(8,u);const j=Math.min(7,Math.floor(u)),f=u-j,at=(r,c)=>lerp(r[1+j][c],r[2+j][c],f);return[lerp(at(a,0),at(b,0),t),Y,lerp(at(a,1),at(b,1),t)]};
// from a spot of one view to the place on the head it shows
const find=(d,v,a,Y)=>{if(v=='u')return a;const s=a<0?-1:1,x=Math.abs(a),c=v=='s'?1:0,g=u=>surf(d,Y,u)[v=='s'?2:0];if(v=='b'){for(let u=8;u>4;u-=.1)if(g(u)>=x)return u;return 4}const top=v=='s'?8:4.6;for(let u=0;u<top;u+=.1)if(g(u)>=(v=='s'?a:x))return v=='s'?u:s*u;return top};
// what changes from one body to another: hers is narrower with a shorter muzzle, a young one's shorter still
const fit=(d,she,kid,snug)=>([x,Y,z])=>{/* the fur lies flat inside a hood or a helmet */if(snug){const a=Math.abs(x);if(a>128)x=Math.sign(x)*(128+(a-128)*.42);if(z>960)z=960+(z-960)*.4}const cat=d==CAT,f=smooth(420,590,Y),q=she?.94-(cat?.07:.09)*f:kid?.95:1,zc=cat?690:640,m=kid?.72:she?(cat?.84:.88):1;return[x*q*d.k,291-(d.chin-Y)*d.k,(d.z0-(z<zc?zc+(z-zc)*m:z))*d.k]};
export const beastOf=s=>s.race.snout=='felino'?CAT:s.race.snout=='dragon'&&s.race.type=='draconido'?DRAKE:null;
// where the eye lies: E centre, U towards the nose, V down, N out. k: its size against a human one
export const beastEye=(s,she,kid)=>{const d=beastOf(s);if(!d)return null;const D=fit(d,she,kid),a=D(d.eye.in),b=D(d.eye.out),E=mul(add(a,b),.5),U=norm(sub(a,b)),r=sub(D(surf(d,d.eye.in[1]+20,1.9)),D(surf(d,d.eye.in[1]-35,1.9))),V=norm(sub(r,mul(U,dot(r,U))));let N=cross(V,U);if(N[2]<0)N=mul(N,-1);return{E,U,V,N,k:d.eye.k*(kid?1.12:she?1.06:1)}};
export const beastLobe=s=>beastOf(s)==CAT?[108,214,-30]:[92,200,-50];
// what is worn on the head: 0 nothing · 1 a hat with its brim, the ears lie back under it · 2 a hood or a helmet, they are folded inside
export const covered=(s,hood)=>{const h=s.armor.helmet;return h=='ninguno'?hood?2:0:/^(sombrero|chambergo|tricornio|boina)/.test(h)?1:2};

export function beastHead(X,over){const{s,B,paint,flat,put}=X,R=s.race,d=beastOf(s),cat=d==CAT,she=B.fem,kid=/^(nino|nina|adolescente)/.test(s.body.build),K=d.k*B.spec.head,D0=fit(d,she,kid,over==2),HP=B.hp,c=s.skin,cream=R.bellyColor;
 const E=beastEye(s,she,kid),D=p=>HP(D0(p)),
  // the socket is flat, so the lids lie on it
  on=(Y,u)=>{const p=D0(surf(d,Y,u));if(u>=1&&u<=3&&Math.abs(Y-d.eye.in[1]+8)<30){const e=sub([Math.abs(p[0]),p[1],p[2]],E.E);return sub(p,mul(E.N,dot(e,E.N)+.6))}return p};
 const g=new Shape(cat?'Cabeza de felinae':'Cabeza de dracónido',{layer:9,mat:'escama',sides:true}),ring=Y=>{const h=[0,1,2,3,4,5,6,7,8].map(u=>on(Y,u));return[...h,...h.slice(1,8).reverse().map(([x,y,z])=>[-x,y,z])].map(HP)},last=d.rows.length-1;
 const rows=d.rows.map(([Y],i)=>g.ring(ring(Y),i==last?{Head:.6,Neck:.4}:{Head:1}));g.solid(()=>{g.loft(rows,'fiera');g.cap(rows[0],'fiera');g.cap(rows.at(-1),'fiera',true)});{const at=new Map(rows.flatMap((r,i)=>r.map((v,k)=>[v,[i,Math.min(k,16-k)]])));for(const F of g.F){F.tag={...F.tag,facet:1};const q=F.f.map(v=>at.get(v)),top=last-(cat?2:1);if(q.every(v=>v&&v[0]>=top&&v[1]<=(v[0]==top?2:3))){F.chart='paladar';F.uv=[[0,0],[1,0],[1,1],[0,1]]}}}flat('paladar','#54202a',.3);
 // the drawing: every patch is placed on the head once and seen from the three sides
 const marks=cat?catMarks(R,c,cream,she):drakeMarks(R,c,cream);
 const PT=(Y,u)=>{const m=u<0?-1:1,p=HP(on(clamp(Y,d.rows[0][0],d.rows[last][0]),Math.abs(u)));return[m*p[0],p[1]+(Y<d.rows[0][0]?-20:Y>d.rows[last][0]?30:0),p[2]]};
 if(!cat)Object.assign(B,{scaly:1});paint('fiera',(x,k)=>{fillAll(x,c);if(!cat)scaleRows(R,c).forEach(({p,f})=>{for(const m of k=='s'?[1]:[1,-1]){if(k=='f'&&p[0][1]>4.2||k=='b'&&p[0][1]<3.8)continue;poly(x,p.map(([Y,u])=>{const q=PT(Y,k=='f'?Math.min(4.6,u):k=='b'?Math.max(3.6,u):u);return k=='s'?[-q[2],q[1]]:[m*q[0],q[1]]}),f)}});for(const{c:col,v,p}of marks){const Q=p.map(([a,Y])=>[Y,find(d,v,a,clamp(Y,d.rows[0][0],d.rows[last][0]))]),L=[];Q.forEach((a,i)=>{const b=Q[(i+1)%Q.length],n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],(a[1]-b[1])*45)/12));for(let j=0;j<n;j++)L.push([lerp(a[0],b[0],j/n),lerp(a[1],b[1],j/n)])});
   if(k=='f'&&L.every(q=>q[1]>4.2)||k=='b'&&L.every(q=>q[1]<3.8))continue;for(const m of k=='s'?[1]:[1,-1])poly(x,L.map(([Y,u])=>{const p=PT(Y,k=='f'?Math.min(4.6,u):k=='b'?Math.max(3.6,u):u);return k=='s'?[-p[2],p[1]]:[m*p[0],p[1]]}),col)}
  const war=s.accessories.find(a=>a.type=='pintura_guerra');if(war)for(const q of[0,26])for(const m of k=='s'?[1]:k=='f'?[1,-1]:[])poly(x,[[430,90+q],[430,102+q],[474,96+q],[474,88+q]].map(([Y,a])=>{const p=PT(Y,find(d,'f',a,Y));return k=='s'?[-p[2],p[1]]:[m*p[0],p[1]]}),war.color);
  if(B.mode?.flat&&k!='b'){const e=(r,h,o)=>{for(const m of k=='s'?[1]:[1,-1])poly(x,Array.from({length:14},(_,i)=>{const t=i/14*2*Math.PI,p=HP(add(E.E,add(mul(E.U,Math.cos(t)*r),mul(E.V,Math.sin(t)*h))));return k=='s'?[-p[2],p[1]]:[m*p[0],p[1]]}),o)};e(26,13,INK);e(22,10,'#f0e2c8');e(11,10,s.face.eyeColor);e(3,8,INK)}},1.5);put(g);
 // solids: P = [x,Y,z,half width,half thickness]
 const sp=(h,P,ch,o={})=>h.blade(P.map(([x,Y,z,w,t])=>({p:D([x,Y,z]),w:w*K,t:(t??w*.5)*K})),o.b||'Head',ch,{side:o.s||[1,0,0],sides:o.n||4}),M=m=>P=>P.map(([x,...r])=>[m*x,...r]);
 // the lower jaw swings on its own bone
 B.joints.Jaw=D([0,cat?500:468,cat?800:775]);flat('boca','#7d2f35',.3);
 {const J=new Shape('Mandíbula',{layer:9,mat:'escama',sides:true}),S=cat?[[616,26,541,34,565,26,590],[642,50,545,58,566,44,605],[692,76,541,84,562,62,612],[742,94,530,102,555,76,604],[800,104,524,112,550,80,588]]:[[541,42,519,46,536,32,557],[572,60,515,64,538,40,578],[612,78,508,84,532,50,574],[660,97,496,104,522,64,564],[702,114,481,121,512,78,553],[728,126,442,132,496,90,546],[782,142,438,149,480,108,536],[818,146,450,152,484,112,512]];
  const n_=S.length-1,r=S.map(([z,a,ya,b,yb,e,ye],i)=>{const h=(i&&i<n_?1:.25)*Math.min(20,(ye-ya)*.42);return J.ring([[0,ya+h,z+(i?0:4)],[a*.74,ya+h*.9,z+(i?0:4)],[a,ya,z],[b,yb,z],[e,ye,z],[0,ye+4,z],[-e,ye,z],[-b,yb,z],[-a,ya,z],[-a*.74,ya+h*.9,z+(i?0:4)]].map(D),'Jaw')});J.solid(()=>{J.loft(r,'quijada');J.cap(r[0],'quijada');J.cap(r.at(-1),'quijada',true)});
  const al=new Map(r.flatMap((q,i)=>q.map((v,k)=>[v,k])));for(const F of J.F){const q=F.f.map(v=>al.get(v));if(!F.f.some(v=>r[n_].includes(v))&&q.every(v=>v<3||v>7)&&!(new Set(F.f.map(v=>r.findIndex(R=>R.includes(v)))).size<2)){F.chart='boca';F.uv=[[0,0],[1,0],[1,1],[0,1]]}}
  flat('quijada',cat&&R.coat=='siames'?mixc(c,R.stripeColor,.62):cream,.5);flat('lengua','#d9807c',.3);flat('diente','#f4ecd8',.3);
  {const t=new Shape('Boca',{layer:9,mat:'escama'}),T=(x,z,y,h,w,b)=>both(m=>sp(t,[[m*x,y,z,w,w],[m*x,y+h*.5,z,w*.8,w*.8],[m*(x-1),y+h,z+2,.8]],'diente',{b}));
   if(cat){sp(t,[[0,544,800,40,8],[0,546,720,40,10],[0,549,655,28,8],[0,556,630,9,3]],'lengua',{b:'Jaw'});T(35,634,532,34,7,'Head');T(29,637,560,-32,6,'Jaw');for(const x of[8,20])T(x,x<9?624:627,534,11,5.5,'Head');for(const[x,z]of[[62,672],[72,700],[82,728]])T(x,z,534,13,6,'Head');for(const[x,z,y]of[[58,684,552],[70,718,546]])T(x,z,y,-13,6,'Jaw')}
   else{sp(t,[[0,466,790,44,8],[0,494,700,40,10],[0,516,610,28,8],[0,530,566,8,3]],'lengua',{b:'Jaw'});for(const[x,z,y]of[[40,556,514],[52,566,512],[80,636,502],[86,668,498],[92,700,492]])T(x,z,y,14,6,'Head');for(const[x,z,y]of[[34,562,536],[58,596,530],[72,646,520],[84,690,506]])T(x,z,y,-15,6,'Jaw')}
   t.inkW=t.P.map(()=>.3);put(t)}
  if(!cat)both(m=>{sp(J,M(m)([[136,470,790,20,12],[150,478,822,13,8],[158,494,852,.8]]),'quijada',{b:'Jaw',s:[0,1,0]});sp(J,M(m)([[118,508,770,16,10],[134,514,800,9,6],[140,524,820,.8]]),'quijada',{b:'Jaw',s:[0,1,0]})});put(J)}
 (cat?catTrim:drakeTrim)({X,s,B,R,sp,M,D,K,c,cream,she,kid,over,flat,paint,put,HP,surf:(Y,u)=>surf(d,Y,u)})}

// ---- felinae
// kinds of coat: name and the colours it arrives with (coat, markings, pale fur, eyes)
export const COATS={rayas:{n:'Rayado',c:['#b87343','#4a2b1f','#dcb98f','#5f9a5a']},rosetas:{n:'Leopardo',c:['#d0a05a','#3a2418','#f0dfc0','#c9a23a']},motas:{n:'Guepardo',c:['#dcae62','#2a1c16','#f3e4c8','#c77f2e']},liso:{n:'Caracal, liso',c:['#b5713f','#33201a','#ecd2ae','#8fa84a']},siames:{n:'Siamés',c:['#e2d2b8','#4b352c','#f3e9d8','#4f8fc4']},tricolor:{n:'Tricolor',c:['#c9793a','#2e2624','#f4ead8','#b9a03a']},esmoquin:{n:'Esmoquin',c:['#3b3842','#1f1d24','#f2ece2','#d0b23a']}};
export const MANES={corto:{n:'Corto',k:.55},normal:{n:'Normal',k:1},largo:{n:'Largo',k:1.32}};
// spots over the whole head, away from the eyes and the muzzle
const spots=(step,f)=>{const o=[];for(let i=0,Y=232;Y<530;Y+=step,i++)for(let j=0;j<14;j++){const a=hash(i*3+1,j*7+2),b=hash(i*5+3,j*11+4),u=.25+(j+(i%2)/2)*step/46+(b-.5)*.22,y=Y+(a-.5)*step*.35;if(u>7.9||y>440&&u<3.1||y>318&&y<440&&u<3.15||y>400&&u>3.6&&u<5.2||y>470&&u>4.6)continue;o.push(...f(y,u,a,b))}return o};
const blob=(c,Y,u,r,a,n=7)=>({c,v:'u',p:Array.from({length:n},(_,i)=>{const t=i/n*2*Math.PI+a*6,q=r*(.82+.36*hash(i+1,a*50));return[u+Math.cos(t)*q/58,Y+Math.sin(t)*q]})});
const catMarks=(R,c,cream,she)=>{const S=R.stripeColor,K=R.coat||'rayas',z=(c,v,...p)=>({c,v,p}),deep=tone(c,.68),half=mixc(c,S,.5),pale=K=='siames'?half:cream,
 brow=w=>she?z(w,'f',[117,331],[44,364],[36,383],[64,370],[127,344],[156,346]):z(w,'f',[117,328],[42,362],[34,388],[62,375],[127,350],[157,346]),
 nape=[z(deep,'b',[215,470],[125,442],[51,507],[-3,482],[-3,640],[215,640]),z(deep,'s',[858,640],[858,520],[930,452],[960,640])];
 const under={tricolor:[z(S,'f',[30,200],[150,200],[176,330],[150,420],[96,426],[104,330],[60,290]),z(S,'s',[820,200],[930,200],[960,330],[900,372],[830,300]),z(cream,'f',[-3,200],[20,210],[30,300],[40,400],[46,474],[-3,474]),z(S,'b',[-3,250],[70,230],[96,330],[50,420],[-3,400]),z(cream,'b',[120,300],[190,290],[200,420],[130,410])],
  esmoquin:[z(cream,'f',[-3,262],[7,290],[13,360],[34,402],[44,474],[-3,474])],
  siames:[z(mixc(c,S,.28),'f',[-3,262],[60,292],[150,318],[186,390],[176,470],[120,560],[-3,580]),z(half,'f',[-3,300],[40,326],[120,334],[158,388],[140,462],[100,560],[-3,580]),z(mixc(c,S,.8),'f',[-3,350],[30,372],[44,420],[84,470],[80,548],[-3,560])]}[K]||[];
 const coat={rayas:[z(S,'f',[-3,200],[46,200],[62,236],[30,246],[18,262],[10,310],[-3,378]),z(S,'f',[84,272],[52,250],[30,246],[40,290],[30,342]),
  z(S,'s',[742,315],[781,289],[823,304],[782,307],[760,324]),
  z(S,'s',[795,343],[893,368],[932,397],[865,393],[838,381],[802,420],[702,442],[784,395],[807,361]),z(S,'s',[737,496],[766,455],[832,449],[862,452],[783,475]),
  z(S,'b',[-3,190],[70,200],[110,262],[66,244],[41,222],[22,275],[16,330],[-3,436]),z(S,'b',[106,262],[66,244],[42,296],[32,360]),z(S,'b',[190,372],[153,366],[80,385],[62,447],[103,403],[153,388])],
  rosetas:spots(40,(y,u,a,b)=>{const r=14+a*4,g=b*6.28;return u<1.6&&y<330?[blob(S,y,u,8,a)]:[blob(S,y,u,r,a,8),blob(tone(c,.80),y,u,r*.56,b,6),{c,v:'u',p:[[u,y],[u+Math.cos(g)*r*1.5/58,y+Math.sin(g)*r*1.5],[u+Math.cos(g+.55)*r*1.5/58,y+Math.sin(g+.55)*r*1.5]]}]}),
  motas:[...spots(27,(y,u,a)=>[blob(S,y,u,6.2+a*2.4,a,6)]),z(S,'f',[36,412],[50,416],[66,462],[84,505],[88,536],[76,536],[68,500],[50,462])],
  liso:[z(tone(c,.84),'f',[-3,220],[16,236],[10,300],[-3,350])]}[K]||[];
 return[z(tone(c,.82),'s',[640,372],[676,420],[716,470],[735,520],[790,470],[735,440],[690,410]),...under,
 // muzzle, brow and lower lid
 ...(K=='siames'?[]:[z(tone(c,1.14),'f',[-4,400],[30,402],[43,472],[86,476],[62,430],[44,412],[36,396]),...(K=='esmoquin'||K=='tricolor'?[]:[z(c,'f',[-3,380],[34,380],[40,474],[-3,474])]),
 z(cream,'s',[560,472],[612,470],[682,466],[733,518],[790,545],[850,560],[850,640],[560,640])]),
 ...(/siames|esmoquin/.test(K)?[]:[z(cream,'f',[99,313],[50,341],[35,366],[118,331])]),z(pale==half?c:cream,'f',[150,366],[112,405],[45,410],[52,430],[82,422],[116,414],[150,384]),
 z(cream,'s',[862,392],[905,388],[905,462],[884,441]),z(cream,'s',[798,495],[862,452],[910,452],[910,540],[850,532]),z(tone(cream,.88),'s',[733,518],[798,495],[850,532],[850,570],[790,560]),
 z('#1d1416','f',she?[176,350]:[168,357],[147,357],[138,366],[146,374]),z('#1d1416','f',[60,392],[33,424],[56,408]),
 ...nape,...coat,brow(K=='liso'?tone(c,.55):S)]};
function catTrim({X,s,B,R,sp,M,D,K,c,cream,she,kid,over,flat,paint,put,HP}){const S=R.stripeColor,nib=tone(S,.55),f=(she?.86:kid?.72:1)*(MANES[R.mane]||MANES.normal).k;flat('felino_c',cream,.5);flat('felino_o',tone(cream,.84),.5);flat('felino_r',S,.5);flat('felino_n',nib,.4);flat('felino_g',tone(c,.76),.5);flat('felino_f',c,.5);flat('felino_d',tone(c,.66),.4);
 const grow=P=>P.map((p,i)=>i?p.map((v,k)=>k<3?lerp(P[0][k],v,f):v*f):p);
 // nose
 {const n=new Shape('Nariz de felino',{layer:10,mat:'escama'}),w=she?.86:1,P=[[-43*w,471,588],[43*w,471,588],[30*w,482,582],[0,474,574],[-30*w,482,582],[0,508,588],[-43*w,478,606],[43*w,478,606],[0,512,606]].map(p=>n.add(D(p),'Head')),[a,b,e,t,l,v,a2,b2,v2]=P;n.solid(()=>{for(const q of[[a,l,t,t],[t,e,b,b],[a,t,b,b],[l,v,t,t],[t,v,e,e],[a,a2,v2,v],[a,v,l,l],[b,v,v2,b2],[b,e,v,v],[a,b,b2,a2],[a2,b2,v2,v2]])n.face(q,{name:'felino_n'})});n.inkW=n.P.map(()=>.4);put(n);
  const q=new Shape('Labio',{layer:10,mat:'tela'});sp(q,[[0,506,594,2.6,2],[0,538,606,2.6,2]],'felino_n');both(m=>sp(q,M(m)([[0,538,607,2.4,2.6],[54*w,546,614,2.6,2.6],[80*w,536,640,1,1]]),'felino_n',{s:[0,1,0]}));q.inkW=q.P.map(()=>.12);put(q)}
 // cheeks of fur, in points, and the ruff under the jaw
 if(over!=3){const g=new Shape('Cachetes de pelo',{layer:10,mat:'escama'}),r=new Shape('Gola de pelo',{layer:9,mat:'escama'});both(m=>{const P=(h,q,ch,s=[0,1,0])=>sp(h,M(m)(grow(q)),ch,{s});
   if(!over)P(g,[[150,424,820,30,14],[200,420,892,29,20],[267,431,1008,.8]],'felino_c');P(g,over?[[118,486,770,34,14],[150,488,850,40,18],[178,530,930,.8]]:[[118,486,770,34,14],[176,482,860,42,24],[259,522,980,.8]],'felino_c',[0,1,.25]);P(g,[[92,520,750,30,14],[144,532,815,36,20],[194,592,881,.8]],'felino_c',[.3,.5,.9]);
   P(r,[[40,566,775,34,12],[56,594,790,36,13],[50,640,802,.8]],'felino_g',[1,0,.3]);P(r,[[110,540,850,30,12],[128,580,870,38,11],[118,640,885,.8]],'felino_g',[.2,0,1]);P(r,[[142,500,905,32,13],[158,555,930,38,11],[150,612,950,.8]],'felino_g',[-.3,0,1]);P(r,[[140,470,960,32,13],[142,530,990,38,11],[118,590,1000,.8]],'felino_d',[-.8,0,.7]);P(r,[[70,500,1000,32,13],[74,556,1014,42,11],[56,628,1002,.8]],'felino_g')});
  sp(r,[[0,500,1006,34,13],[0,566,1020,44,11],[0,655,1002,.8]],'felino_d');r.inkW=r.P.map(()=>.55);put(g);put(r)}
 // fringe swept to one side
 if(!over){const g=new Shape('Flequillo',{layer:12,mat:'escama'}),L=she?1.12:1,lk=(P,ch='felino_f',s=[.5,.6,.6])=>sp(g,P.map((p,i)=>i?p.map((v,k)=>k<3?lerp(P[0][k],v,i>1?L:1):v):p),ch,{s});
  lk([[48,226,770,12,8],[8,206,712,27,12],[-58,216,664,24,10],[-88,248,632,13,7],[-108,284,618,.8]]);lk([[52,234,762,10,8],[18,222,704,20,10],[-34,246,655,15,7],[-62,290,640,.8]],'felino_d');lk([[46,216,785,10,8],[6,194,738,20,10],[-62,166,686,.8]]);lk([[56,218,800,10,8],[30,192,780,17,9],[-13,160,764,.8]]);lk([[30,214,840,18,8],[62,212,790,18,8],[86,232,742,.8]],'felino_d');
  if(she){lk([[-30,222,800,12,8],[-72,214,742,18,9],[-112,246,700,11,6],[-122,292,690,.8]]);lk([[62,222,790,10,8],[88,236,742,15,8],[104,284,706,.8]])}put(g)}
 // ears: a cone open to the front, dark behind with a pale diamond, and a forked tuft
 if(over!=2&&over!=3){const g=new Shape('Orejas de felino',{layer:12,mat:'escama'}),low=over==1,k=kid?.8:1;
  both(m=>{const e=m>0?'EarL':'EarR',J=[140,300,875],sz=she?1.02:1;B.joints[e]=D([m*J[0],J[1],J[2]]);
   // under a hat they hang back, out of its brim
   if(low){B.joints[e]=D([m*175,345,890]);const q=(P,ch)=>sp(g,M(m)(P),ch,{b:e,s:[.25,1,-.25]});q([[150,338,880,26,12],[206,366,930,44,13],[244,408,985,26,9],[262,436,1012,9,5]],'felino_r');q([[168,350,872,10,6],[214,376,916,24,9],[250,416,978,.8]],'felino_c');q([[254,424,1000,10,6],[280,462,1034,.8]],'felino_n');return}
   const At=([x,Y,z])=>{const p=[(x-J[0])*sz,(Y-J[1])*k*sz,(z-J[2])];return D([m*(J[0]+p[0]),J[1]+p[1],J[2]+p[2]])};
   // section: inner front, rim, hollow, rim, outer edge, back, rear, inner back
   const base=[[88,228,782],[104,242,780],[146,300,866],[180,306,868],[194,312,880],[166,320,930],[128,300,985],[84,250,900]],
    mid=[[98,200,796],[112,206,794],[156,236,866],[190,238,866],[202,240,878],[166,230,934],[128,214,980],[90,206,880]],
    up=[[130,148,838],[138,150,838],[164,160,868],[186,160,866],[191,160,876],[172,155,908],[150,148,930],[130,148,876]],
    tip=[[162,98,868],[165,98,867],[170,99,872],[175,98,869],[177,98,873],[175,97,884],[168,96,887],[162,97,878]],T=[base,mid,up,tip].map(r=>g.ring(r.map(At),e));
   g.solid(()=>{g.loft(T,'x_');g.cap(T[0],'x_');g.cap(T[3],'x_',true)});for(const F of g.F)if(/^x_/.test(F.chart)){const i=F.tag?.i;F.chart=F.tag&&i==1?'felino_o':F.tag&&i==2?'felino_c':'felino_r'}
   const bl=(P,ch,s=[1,0,0])=>g.blade(P.map(([x,Y,z,w,t])=>({p:At([x,Y,z]),w:w*K,t:(t??w*.5)*K})),e,ch,{side:s});
   bl([[168,112,872,10,8],[174,82,874,8,7],[174,36,880,.8]],'felino_n');bl([[172,110,880,9,7],[183,82,884,8,6],[194,48,896,.8]],'felino_n');{const q=new Shape('Pelo de la oreja',{layer:12,mat:'escama'}),h=g;q.blade([[128,306,812,26,5],[142,262,824,19,5],[150,204,838,.8]].map(([x,Y,z,w,t])=>({p:At([x,Y,z]),w:w*K,t:(t??.8)*K})),e,'felino_c',{side:[.8,0,-.6]});q.inkW=q.P.map(()=>.25);put(q)}
   // the diamond rests on the back
   {const o=[[176,172,906],[184,214,906],[160,258,938],[147,216,958]],a=o.map(p=>At([p[0]+5,p[1],p[2]+4])),b=o.map(p=>At([p[0]-7,p[1],p[2]-6])),A=a.map(p=>g.add(p,e)),C=b.map(p=>g.add(p,e));g.solid(()=>{g.face(A,{name:'felino_c'});g.face([...C].reverse(),{name:'felino_c'});A.forEach((v,i)=>{const j=(i+1)%4;g.face([v,C[i],C[j],A[j]],{name:'felino_c'})})})}});g.inkW=g.F.reduce((w,F)=>{if(F.chart.startsWith('felino_n'))for(const i of F.f)w[i]=.4;return w},g.P.map(()=>1));put(g);B.ears={who:'felinae',face:s.face.expression}}}

// ---- dragonborn
export const mixc=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(lerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),t)).toString(16).padStart(2,'0')).join('');
// one scale: a leaf that hangs over the next row. Three tones of the skin, a dark gap, and some in the colour of the scales
const scaleTone=(c,d,h)=>h>.80?d:h>.66?mixc(c,d,.5):h>.36?tone(c,1.10):h>.14?c:tone(c,.88);export const hash=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233)*43758.5453;return v-Math.floor(v)};
export const SCALES={mosaico:'Mosaico',franjas:'Franjas',degradado:'Degradado',manchas:'Manchas',rombos:'Rombos',coral:'Coral',liso:'Lisas'};
// which colour a scale takes in each pattern; Y and u say where it lies, i and j its row and place
export const scaleAt=(K,c,d,Y,u,i,j,a=1)=>{const h=hash(i,j)*a,skin=h>.45?tone(c,1.10):h>.16?c:tone(c,.88),hot=h>.5?d:mixc(c,d,.78),t=j+(((i%2)+2)%2)/2;
 if(K=='franjas')return(((Y+u*34)/66)%1+1)%1<.42?hot:skin;
 if(K=='degradado'){const q=clamp((u-1.6)/4.6+(Y-380)/700+(h-.5)*.22);return mixc(tone(c,h>.5?1.06:.95),d,Math.round(q*5)/5)}
 if(K=='manchas'){const n=Math.sin(Y*.047+u*1.9)+Math.sin(Y*.021-u*2.7+2)+(h-.5)*.35;return n>.55?d:n>.25?mixc(c,d,.5):skin}
 if(K=='rombos'){const m=Math.abs(((t%4)+4)%4-2)/2+Math.abs(((i%6)+6)%6-3)/3;return m<.30||m>.82&&m<1.12?hot:skin}
 if(K=='coral')return((t%3)+3)%3<1&&i%2==0?d:((i%4)+4)%4==1?mixc(c,d,.45):skin;
 return scaleTone(c,d,h)};
const scaleRows=(R,c)=>{if(R.scaleStyle=='liso')return[];const o=[],gap=tone(c,.66),put=(Y,u,h,w,i,j,a)=>{const leaf=k=>[[Y-h*.55*k,u],[Y-h*.25*k,u+w*.48*k],[Y+h*.25*k,u+w*.46*k],[Y+h*.85*k,u+w*.06],[Y+h*.25*k,u-w*.46*k],[Y-h*.25*k,u-w*.48*k]];o.push({p:leaf(1.12),f:gap},{p:leaf(.86),f:scaleAt(R.scaleStyle,u>4.4?tone(c,.88):c,R.scaleColor,Y,u,i,j,a)})};
 // small on the muzzle, larger towards the cheek and the nape; the middle of the face and the brow stay clean
 for(let i=0,Y=430;Y<512;Y+=18,i++)for(let j=0;j<7;j++){const u=1.2+(j+(i%2)/2)*.26;if(u<2.85)put(Y,u,15,.235,i,j,.95)}
 for(let i=0,Y=225;Y<560;Y+=21,i++)for(let j=0;j<14;j++){const u=2.9+(j+(i%2)/2)*.40;if(u>7.7||Y<400&&Y>325&&u<3.35)continue;put(Y,u,18,.36,i+20,j,1)}return o};
// the same scales down the neck, pale in front. half(y): middle and half depth of the neck there
export const neckScales=(R,c,bl,w,half)=>(x,k)=>{fillAll(x,c);const gap=tone(c,.66);if(R.scaleStyle!='liso')for(let i=0,y=206;y<372;y+=12,i++)for(let j=-9;j<10;j++){const a=(j+(i%2)/2)*14,d=s=>[[a,y-7*s],[a+7*s,y-3*s],[a+6*s,y+4*s],[a,y+10*s],[a-6*s,y+4*s],[a-7*s,y-3*s]];poly(x,d(1.1),gap);poly(x,d(.86),scaleAt(R.scaleStyle,c,R.scaleColor,590-(291-y)/.55,k=='b'?8-Math.abs(a)/26:4.6+a/34,i+50,Math.abs(j)))}
 if(k!='b')for(let y=200;y<370;y+=14){const[m,h]=half(y),z=m+h*.62;if(k=='f'){const a=w*(y<330?.78:.94);poly(x,[[-a,y],[a,y],[a*.96,y+12],[0,y+17],[-a*.96,y+12]],bl);line(x,[[-a*.96,y+12],[0,y+17],[a*.96,y+12]],shadow(bl),2.4)}else{poly(x,[[-400,y-2],[-z,y-2],[-z+4,y+6],[-z,y+13],[-400,y+13]],bl);line(x,[[-400,y+13],[-z,y+13]],shadow(bl),2.4)}}};
const drakeMarks=(R,c,cream)=>{const z=(c,v,...p)=>({c,v,p}),lo=tone(c,.62),hi=tone(c,1.28);return[
 // the socket, the bridge and the nostrils
 z(lo,'f',[30,352],[92,322],[168,300],[176,330],[140,345],[70,372],[40,392]),z('#1a1420','f',[150,341],[126,350],[118,366],[128,370]),z('#1a1420','f',[66,378],[46,397],[62,390]),z(tone(c,1.12),'f',[-3,386],[33,392],[37,436],[-3,452]),z(hi,'f',[-3,449],[39,434],[41,439],[-3,455]),
 z(INK,'f',[40,474],[42,457],[54,448],[63,453],[58,462],[48,476]),z(lo,'f',[32,392],[44,396],[42,424],[36,436])]};
function drakeTrim({X,s,B,R,sp,M,D,K,c,cream,she,kid,over,flat,paint,put}){const P=R.plateColor,G=R.gemColor,slim=she?.88:kid?.8:1;flat('placa_d',P,.5);flat('placa_o',tone(P,.5),.5);flat('gema_d',G,.5);flat('cuerno_d',tone(c,.92),.5);flat('punta_d',R.hornColor,.5);flat('ceja_d',tone(c,1.06),.5);flat('colmillo',tone(cream,1.1),.4);
 const g=new Shape('Placas de la cabeza',{layer:11,mat:'escama'}),b=new Shape('Cejas de escama',{layer:10,mat:'escama'});
 // a row of plates from the forehead to the nape: each is a leaf with a ridge, lying over the next
 if(R.crest!='ninguna'){const leaf=q=>{sp(g,q.map(([x,Y,z,w,t],i)=>[x,Y+(i==2?20:17),z+(Y>300&&z>900?-7:5),i<2?w+5:w,t]),'placa_o');sp(g,q,'placa_d')};if(!over)for(const q of[[[0,306,614,10,8],[0,262,626,62,15],[0,206,664,.8]],[[0,262,650,16,10],[0,192,706,80,20],[0,124,788,.8]],[[0,206,770,30,12],[0,172,850,66,18],[0,146,935,.8]]])leaf(q);
  for(const q of[[[0,196,958,30,12],[0,250,1014,78,16],[0,332,1070,.8]],[[0,280,1022,30,12],[0,344,1044,84,16],[0,438,1076,.8]],[[0,396,1032,22,10],[0,446,1042,55,14],[0,520,1058,.8]],[[0,490,1018,16,8],[0,530,1018,38,11],[0,592,1014,.8]]].slice(over?2:0))if(over!=2)leaf(q)}
 if(over!=2)both(m=>{const q=(a,ch='placa_d',s=[0,1,0])=>sp(g,M(m)(a.map((p,i)=>i==2?p.map((v,k)=>k<3?lerp(a[1][k],v,she?.86:1):v):p)),ch,{s});
  if(!over)q([[138,352,728,5,5],[172,330,800,38,16],[226,286,905,.8]],'placa_d',[0,1,-.1]);q([[126,428,728,5,5],[162,404,806,38,16],[216,380,925,.8]],'placa_d',[0,1,-.1]);q([[142,436,846,6,5],[166,452,872,22,11],[190,470,905,.8]]);
  if(!over)q([[92,318,648,5,5],[116,294,690,20,12],[138,262,742,.8]],'placa_d',[.6,.6,.2])});put(g);
 if(over!=2)both(m=>sp(b,M(m)([[26,376,600,5,7],[44,362,606,13,12],[96,330,640,17,13],[150,306,704,15,11],[176,300,770,2,3]]),'ceja_d',{s:[0,1,.3]}));if(b.F.length)put(b);
 // the gem
 if(!over){const j=new Shape('Gema',{layer:12,mat:'escama'});sp(j,[[0,272,612,1,1],[0,310,588,23,13],[0,348,580,1,1]],'gema_d');put(j)}
 // small fangs at the corners of the mouth
 {const t=new Shape('Dientes',{layer:11,mat:'escama'});both(m=>{sp(t,M(m)([[76,498,584,9,8],[78,514,586,10,9],[72,540,586,.8]]),'colmillo',{s:[.6,0,1]});});t.inkW=t.P.map(()=>.45);put(t)}
 // horns: out and back, then up, with the last third pale
 const hk=HORNS[R.horns]?R.horns:R.horns=='ninguno'?null:'dragon';if(!over&&hk){const h=new Shape('Cuernos',{layer:12,mat:'escama'});for(const H of HORNS[hk].p){const o=H.b[0],q=(L,t=1)=>L.map(([x,Y,z,w])=>[lerp(o[0],x,slim),lerp(o[1],Y,slim),lerp(o[2],z,slim),w*slim*t,w*slim*.92*t]);both(m=>{if(H.only&&H.only!=m)return;sp(h,M(m)(q(H.b)),'cuerno_d',{n:6,s:H.s||[0,1,.3]});sp(h,M(m)(q([H.b.at(-1),...H.t],.95)),'punta_d',{n:6,s:H.st||H.s||[0,.4,1]})})}put(h)}}
// horns: b in the colour of the scales, t the pale tip. [x, Y, z, half width]
const SWEPT={b:[[92,262,752,52],[124,232,816,58],[162,204,892,56],[190,168,958,50],[200,128,1002,41]],t:[[190,88,1016,31],[160,50,988,17],[112,24,940,1]]},thin=(P,k)=>({b:P.b.map(([x,y,z,w])=>[x,y,z,w*k]),t:P.t.map(([x,y,z,w])=>[x,y,z,w*k])});
export const HORNS={dragon:{n:'Hacia atrás',p:[SWEPT]},
 rectos:{n:'Rectos',p:[{b:[[92,256,750,46],[116,214,836,43],[138,176,926,37],[154,144,1006,29]],t:[[166,112,1078,17],[176,84,1140,1]]}]},
 carnero:{n:'De carnero',p:[{b:[[92,236,780,48],[140,178,824,52],[200,166,888,50],[240,216,938,46],[250,300,938,40],[240,368,880,33]],t:[[236,392,810,24],[246,372,750,14],[262,334,722,1]],s:[.6,.2,1],st:[1,0,.2]}]},
 toro:{n:'De toro',p:[{b:[[96,254,770,46],[158,214,790,47],[222,186,792,40]],t:[[270,142,776,28],[286,88,754,14],[272,40,736,1]],s:[0,.3,1]}]},
 espiral:{n:'En espiral',p:[{b:[[84,244,752,38],[126,186,792,36],[108,128,846,32],[150,74,872,27]],t:[[134,22,916,20],[166,-26,934,11],[160,-74,956,1]],s:[.3,.2,1]}]},
 cuatro:{n:'Dos pares',p:[thin(SWEPT,.78),{b:[[136,306,800,27],[184,280,880,27],[222,250,948,22]],t:[[240,212,992,13],[240,172,1014,1]]}]},
 cortos:{n:'Cortos',p:[{b:[[88,252,742,36],[104,208,780,33],[114,172,820,26]],t:[[118,138,854,14],[116,108,878,1]]}]},
 partido:{n:'Uno roto',p:[{...SWEPT,only:1},{b:SWEPT.b.slice(0,3),t:[[172,196,914,40],[180,178,926,6]],only:-1}]},
 chicos:{n:'Chicos',p:[{b:[[84,254,740,24],[94,224,764,21]],t:[[102,196,790,12],[104,172,812,1]]}]}};
HORNS.lira={...HORNS.dragon,same:1};

// ---- ears that answer: how far they lie back, how far out, how much they turn, for each mood of the tail
const EAR={tranquila:[0,.04,0],alegre:[-.10,.02,-.12],juguetona:[-.05,.10,.18],curiosa:[-.14,-.04,-.25],orgullosa:[-.06,0,0],alerta:[-.16,-.06,-.20],amenazante:[.55,.30,.35],enojada:[.72,.34,.50],triste:[.30,.62,.20],miedo:[.90,.46,.40]};
export function poseEars(ch,mood,n,dur){const E=EAR[mood]||EAR.tranquila,out={},quick=(t,a)=>{const d=(t-a+1.5)%1-.5,w=.20/Math.max(.6,dur);return Math.abs(d)<w?Math.cos(d/w*Math.PI/2)**2:0};
 for(const[b,m]of[['EarL',1],['EarR',-1]])out[b]=Array.from({length:n},(_,i)=>{const t=i/n,f=dur>1.4?quick(t,m>0?.32:.71)+.7*quick(t,m>0?.40:2):0,br=Math.sin(2*Math.PI*t+m*.6),odd=mood=='curiosa'&&m<0?.35:0;
  const x=-(E[0]+odd*.6+.03*br+.20*f),z=-m*(E[1]+odd*.5+.02*br+.10*f),y=m*(E[2]+.42*f),[a,c,e]=[x,y,z].map(v=>[Math.sin(v/2),Math.cos(v/2)]);
  const q=(p,r)=>[p[3]*r[0]+p[0]*r[3]+p[1]*r[2]-p[2]*r[1],p[3]*r[1]-p[0]*r[2]+p[1]*r[3]+p[2]*r[0],p[3]*r[2]+p[0]*r[1]-p[1]*r[0]+p[2]*r[3],p[3]*r[3]-p[0]*r[0]-p[1]*r[1]-p[2]*r[2]];return q(q([0,0,e[0],e[1]],[a[0],0,0,a[1]]),[0,c[0],0,c[1]])});return out}
