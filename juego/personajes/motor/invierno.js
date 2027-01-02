// invierno.js — clothes for the cold: coats lined with fur, quilted and hooded jackets, warm caps and mittens, of old times and of today.
// Same rules as wardrobe.js: every piece grows from the body's own rings or from the clothes already worn, so it fits every build.
// `color` is the cloth, `color2` the fur or the knitted trim, `band` (coats) or `color3` (caps) the small details.
import {Shape,lerpP} from './kit.js';
import {clamp,lerp,smooth,norm,rng} from './mesh.js';
import {tools,worn} from './uniform.js';
import {surface,hood,mantle,headAt} from './armor.js';
import {skirts} from './medieval.js';
import {FINGERS} from './hand.js';
import * as D from './paint.js';
const{poly,line,mir,fillAll,seam,shadow,tone,INK}=D,TAU=2*Math.PI,both=f=>{f(1);f(-1)};
export const WARM=['pelliza','zamarra','chaqueta_pieles','plumon','parka','abrigo_lana'];
export const WARMHATS=['gorro_piel','capucha_piel','gorro_lana','gorro_orejeras','gorro_ruso'];
export const WARMCOL={pelliza:{color:'#7a2f35',color2:'#d9c7a6',lining:'#d9c7a6',band:'#d8b25a'},zamarra:{color:'#9a6a42',color2:'#efe4cf',lining:'#efe4cf',band:'#4a3020'},chaqueta_pieles:{color:'#7d5f45',color2:'#b79a78',lining:'#5a4030',band:'#4a3020'},plumon:{color:'#3f7d8c',color2:'#2b4f5c',lining:'#2b3138',band:'#f1ece4'},parka:{color:'#6b7350',color2:'#cdb08a',lining:'#d98a3f',band:'#3a3436'},abrigo_lana:{color:'#c49a63',color2:'#8f6c40',lining:'#7a3030',band:'#5a3a26'},
 gorro_piel:{color:'#7a2f35',color2:'#8a6a4a',color3:'#d8b25a'},capucha_piel:{color:'#5b6b52',color2:'#d9c7a6',color3:'#5a3d2c'},gorro_lana:{color:'#c0453f',color2:'#f1e9d8',color3:'#f1e9d8'},gorro_orejeras:{color:'#3f6f8f',color2:'#f1e9d8',color3:'#d8823f'},gorro_ruso:{color:'#4f4a44',color2:'#a98a66',color3:'#c9a05a'}};
// the colours a warm piece starts with when it is chosen; colours the player has already changed are kept
export const warmStart=(o,t,was)=>{const n=WARMCOL[t],w=WARMCOL[was];if(n&&(!w||Object.keys(w).every(k=>o[k]==w[k])))Object.assign(o,n)};
const dot=(x,X,Y,r,c)=>{x.beginPath();x.arc(X,Y,r,0,7);x.fillStyle=c;x.fill();x.lineWidth=2.4;x.strokeStyle=INK;x.stroke()};
// tufts of fur: two flat tones, pointing down. h is the height of a row
export const pelaje=(c,h=22)=>x=>{fillAll(x,c);const r=rng(9),dk=tone(c,.86),lt=tone(c,D.lum(c)>.6?1.06:1.14);for(let y=-120,i=0;y<1400;y+=h,i++)for(let q=-460+(i%2)*h*.55;q<460;q+=h*1.1){const d=(r()-.5)*h*.5,k=r();if(k<.85)poly(x,[[q-h*.34,y-h*.35],[q+h*.34,y-h*.35],[q+d,y+h*1.05]],k<.55?dk:lt)}};
// a thick roll of fur along a path of points; every second section is thinner, so its edge is uneven like fur
const roll=(g,P,w,t,wt,ch,side=[0,1,0],sides=6)=>g.blade(P.map((p,i)=>{const k=i==0||i==P.length-1?.72:i%2?1.08:.92;return{p,w:w*k,t:t*k,...(typeof side=='function'&&{s:side(p,i)})}}),wt,ch,{side:typeof side=='function'?undefined:side,sides});

// ---- coats and jackets
export function warm(X){const{s,B,L,Y,paint,flat,strip,put,cover,parts}=X,o=s.outer,t=o.type,c=o.color,m=o.color2,b=o.band,T=B.D.torso,W=B.D.neck[0],A=B.D.arm,K=s.cloth.worn,sm=seam(c),dk=shadow(c),pel=t=='pelliza',zam=t=='zamarra',pie=t=='chaqueta_pieles',plu=t=='plumon',par=t=='parka',lan=t=='abrigo_lana',hooded=par||lan,skirt=/^falda/.test(s.bottom.type)||s.dress.type!='ninguno',long=pel||hooded;
 flat('forro',o.lining,.2);flat('detalle_inv',b,.3);paint('piel_inv',pelaje(m,20),1);
 const hem=long?Y[4]+34:plu?Y[5]+18:Y[5]+34,e=(skirt?20:14)+(plu?3:0),y1=pel?1085:lerp(Y[6],1010,hooded?.42:0),QH=plu?(hem-Y[0]+26)/6:0;
 const base=(x,k)=>{if(pie)pelaje(c,26)(x);else{fillAll(x,c);if(o.pattern!='liso')D.pattern(x,o.pattern,m,[-420,260,840,1160],1,c);worn(x,c,K,7)}};
 // the front: one closed line, with what closes it
 const toggles=(x,ys,w)=>{for(const y of ys){for(const q of[-4,4])line(x,[[-w,y+q],[w,y+q]],INK,5);for(const q of[-4,4])line(x,[[-w,y+q],[w,y+q]],b,2.8);both(q=>dot(x,q*w,y,5,b));poly(x,[[-15,y-6],[15,y-6],[19,y],[15,y+6],[-15,y+6],[-19,y]],b);line(x,[[-15,y-6],[15,y-6],[19,y],[15,y+6],[-15,y+6],[-19,y]],INK,2.8,true)}};
 const ev=(n,d=-6)=>Array.from({length:n},(_,i)=>lerp(Y[1]+14,Y[4]+d,i/(n-1)));
 const front=(x,y0,y9)=>{if(pie){line(x,[[0,y0],[0,y9]],shadow(c),7);return}if(pel)return;if(plu||par){line(x,[[0,y0],[0,y9]],par?tone(c,.86):b,par?30:9);if(par)both(q=>line(x,[[q*15,y0],[q*15,y9]],INK,2.8));else line(x,[[0,y0],[0,y9]],INK,2.6)}else{line(x,[[3,y0],[3,y9]],INK,3.4);if(zam)line(x,[[-6,y0],[-6,y9]],tone(c,1.25),2.4)}};
 const low=(x,k)=>{const f=k=='f';if(f)front(x,Y[4],1400);if(hooded&&f)mir(x,()=>{const X0=T[5][1]*.38,X1=T[5][1]*.96,q=Y[5]+22,P=[[X0,q],[X1,q-6],[X1,q+78],[X0,q+80]];poly(x,P,tone(c,.93));line(x,P,INK,3.2,true);poly(x,[[X0-3,q-2],[X1+3,q-8],[X1+2,q+20],[(X0+X1)/2,q+30],[X0-2,q+22]],tone(c,1.05));line(x,[[X0-3,q-2],[X1+3,q-8],[X1+2,q+20],[(X0+X1)/2,q+30],[X0-2,q+22]],INK,3.2,true);dot(x,(X0+X1)/2,q+18,4.6,b)});if(hooded&&k=='b'){line(x,[[0,Y[5]+40],[0,1400]],INK,3.4)}if(pel)for(const q of[60,130])mir(x,()=>line(x,[[q,Y[5]],[q*1.25,1200]],dk,5))};
 paint('exterior',(x,k)=>{base(x,k);const f=k=='f';
  if(plu)for(let y=hem-QH*8;y<hem+60;y+=QH){poly(x,[[-400,y+QH*.80],[400,y+QH*.80],[400,y+QH],[-400,y+QH]],tone(c,.88));line(x,[[-400,y+QH],[400,y+QH]],seam(c),3)}
  if(f)front(x,280,hem+90);
  if(pel&&f)toggles(x,ev(4),44);if(lan&&f)toggles(x,ev(4,18),34);
  if(par&&f){for(let y=Y[1];y<Y[5];y+=54)dot(x,0,y,5,b);line(x,[[-300,Y[3]+26],[300,Y[3]+26]],sm,3);mir(x,()=>{line(x,[[24,Y[3]+30],[30,Y[3]+58]],b,4)})}
  if(zam){mir(x,()=>{line(x,[[T[2][1]*.62,Y[0]],[T[3][1]*.60,Y[3]],[T[4][1]*.64,hem+30]],INK,3);line(x,[[T[2][1]*.62-7,Y[0]],[T[3][1]*.60-7,Y[3]],[T[4][1]*.64-7,hem+30]],tone(c,1.25),2.4);if(f){line(x,[[T[4][1]*.34,Y[4]+10],[T[4][1]*.62,Y[4]-18]],INK,9);line(x,[[T[4][1]*.34,Y[4]+10],[T[4][1]*.62,Y[4]-18]],m,4)}});if(f)for(const y of ev(4,14))dot(x,-1,y,7,b)}
  if(lan||pel){if(k=='b')mir(x,()=>line(x,[[T[1][1]*.72,Y[1]],[T[3][1]*.5,Y[3]],[T[4][1]*.46,hem]],sm,3));if(lan){line(x,[[-300,Y[1]+2],[300,Y[1]+2]],INK,3);line(x,[[-300,Y[1]-5],[300,Y[1]-5]],tone(c,1.2),2.4)}}
  if(long)low(x,k)},.95);
 const ring=(x,t0,w,col)=>{const i=Math.min(4,Math.floor(t0)),p=lerpP(A[i],A[i+1],t0-i);line(x,[[p[0]+70,p[1]-42],[p[2]-70,p[3]+42]],col,w)};
 paint('exterior_manga',(x,k)=>{base(x,k);if(!pie)mir(x,()=>{if(plu)for(const q of[1.2,2.05,2.9,3.75]){ring(x,q-.09,9,tone(c,.88));ring(x,q,3,sm)}else{line(x,[[A[2][0]+22,A[2][1]+2],[A[2][0]-22,A[2][1]+18]],dk,4.4);line(x,[[A[3][0]-4,A[3][1]-6],[A[3][0]-34,A[3][1]+8]],dk,4)}if(par||lan)ring(x,4.3,4,sm)})},.9);
 const S=plu?[[0,12],[.65,27],[1.2,17],[1.6,27],[2.05,17],[2.5,27],[2.9,17],[3.3,27],[3.75,17],[4.2,27],[4.6,16]]:pie?[[0,12],[.5,22],[1.4,23],[2.4,22],[3.4,20],[4.5,20]]:pel?[[0,10],[.6,17],[1.5,18],[2.5,18],[3.5,20],[4.5,24]]:[[0,10],[.6,17],[1.5,17],[2.5,17],[3.5,17],[4.7,17]];
 // a skirt or a dress is not drawn where the closed coat hides it
 for(const p of parts)if(/^(Falda|Vestido|Delantal|Cinto del vestido|Moño)$/.test(p.name)){const y9=(long?y1:hem)-70,lo=F=>Math.max(...F.f.map(v=>p.px[v][1]));p.F=/^(Cinto del vestido|Moño)$/.test(p.name)?[]:p.F.filter(F=>F.tag?.sleeve||lo(F)>y9||pel&&lo(F)>hem&&F.f.some(v=>p.px[v][2]>0&&Math.abs(p.px[v][0])<70))}
 // ---- the long ones hang below the waist
 let sk=null;const N=pel?16:20;if(long){paint('faldon_inv',(x,k)=>{base(x,k);low(x,k)},.9);sk=skirts(X,{name:'Faldón de abrigo',chart:'faldon_inv',lining:'forro',y0:hem-10,y1,e:e+1.5,gap:4,arcs:[[2,358]],n:N,rows:pel?5:3,flare:(an,q)=>(pel?34:9)*q,fold:pel?.7:.2,layer:5,...(pel&&{cut:q=>[lerp(3,17,q*q),lerp(357,343,q*q)]})});sk.plain=1}
 /* narrower at the shoulder when the cape of a hood lies over it */if(/^capucha/.test(s.armor.helmet))for(const q of S)if(q[0]<1.3)q[1]=Math.min(q[1],q[0]?11:8);
 const coat=put(L.top('Chaqueta',{layer:5,e,neckE:9,chart:'exterior',sleeveChart:'exterior_manga',sleeveSpec:S,open:q=>2,hem,flare:plu?-4:pie?6:long?0:4,lining:'forro',...(pie&&{drop:q=>q%2?16:-8})}));
 if(plu&&B.spec.youth)coat.plain=1; /* the inside of a sleeve is of its own cloth: at a bent elbow the two sides meet */flat('forro_m',pie?tone(c,.9):c,.2);for(const F of coat.F)if(F.tag?.inside&&F.f.every(i=>Object.keys(coat.W[i]).some(k=>/^(UpperArm|Forearm|Hand)/.test(k))))F.chart='forro_m';
 // nothing of the shirt shows under a closed coat: only its tail, if it is longer
 {const sh=parts.find(p=>p.name=='Torso');if(sh)sh.F=sh.F.filter(F=>!F.tag?.sleeve&&!long&&Math.max(...F.f.map(v=>sh.px[v][1]))>hem+6);parts.splice(0,parts.length,...parts.filter(p=>!/^(Cuello|Corbatín|Puños|Puños de punto|Puños de la camisa)$/.test(p.name)))}
 for(let i=0;i<5;i++)cover.add('brazo'+i);cover.add('hombro');cover.add('torso');
 const /* trims have the faces they need: they are not divided again */fur=(n,l=6)=>Object.assign(new Shape(n,{layer:l,mat:'tela'}),{plain:1}),M=pel?5:3,col=(r,i)=>r*(N+1)+i;
 // ---- hem
 if(pel){const g=fur('Orilla de piel'),idx=Array.from({length:N+1},(_,i)=>col(M,i));roll(g,idx.map(i=>{const p=sk.px[i];return[p[0]*1.01,p[1]-8,p[2]*1.01]}),20,11,(p,k)=>sk.W[idx[k]],'piel_inv',[0,1,0],4);
  // both edges of the front, from the collar down
  const{on}=tools(X);both(q=>{const P=[],Q=[];for(const y of[Y[0]+4,Y[1]+4,Y[2]+4,Y[3],Y[4]]){const p=on(q*13,y,e+5);P.push(p);Q.push(L.wt(y))}for(let r=1;r<=M;r++){const i=col(r,q>0?0:N),p=sk.px[i];P.push([p[0]+q*(r<2?9:4),p[1]-(r==M?14:0),p[2]+5]);Q.push(sk.W[i])}roll(g,P,13,8,(p,k)=>Q[k],'piel_inv',[1,0,0],4)});put(g)}
 if(zam){const g=fur('Orilla de borrego'),P=k=>L.sect(hem-4,e+k);g.loft([[-15,5],[-6,13],[10,13],[19,4]].map(([d,k])=>g.ring(P(k).map(p=>[p[0],hem+d,p[2]]),L.hang(.7))),'piel_inv');put(g.hem(4))}
 if(plu){flat('puno_inv',m,.5);const g=fur('Elástico');g.loft([[hem-12,e-1],[hem+12,e-6]].map(([y,k])=>g.ring(L.sect(y,k),L.hang(.7))),'puno_inv');put(g.hem(4))}
 if(plu){const g=fur('Acolchado',5),R=[];for(let i=3;i>0;i--)for(const[q,k]of[[0,1],[.5,11],[.94,i==1?5:1]])if(i==3||q)R.push([hem-QH*(i-q),e+k]);g.loft(R.map(([y,k])=>g.ring(L.sect(y,k),y>Y[5]?L.hang(.7):L.wt(y))),'exterior');put(g.hem(4))}
 // ---- cuffs
 {const g=fur('Vueltas de manga'),f=(R,ch)=>{for(const q of'LR')g.loft(R.map(([t,k])=>g.ring(L.arm(q,t,k),L.armW(q,t))),ch,{flip:q=='R'})};
  if(pel||zam||pie)f([[4.1,pel?21:19],[4.3,pel?37:34],[4.95,pel?36:33],[5.2,pel?22:19]],'piel_inv');else if(plu)f([[4.5,18],[4.7,10],[5.3,10]],'puno_inv');else{flat('puno_inv',tone(c,.86),.5);f([[4.62,19],[5.25,20]],'puno_inv')}put(g.hem(4))}
 // ---- collar, or the hood lying on the back
 const nk=B.rows.neck,at=(a,k,y,z=0)=>{const r=L.at(nk,a);return[r[0]*k,y,r[2]*k+z]},nw={Neck:.25,Chest:.75};
 if((pel||zam||pie)&&!/^capucha/.test(s.armor.helmet)){const g=fur('Cuello de piel',7),n=11,big=pel?1:zam?.86:.94;roll(g,Array.from({length:n},(_,i)=>{const a=lerp(.24,TAU-.24,i/(n-1)),f=Math.cos(a);return at(a,1.62,lerp(312,352,smooth(-.6,1,f)),f>0?16*f:-6)}),36*big,23*big,nw,'piel_inv',(p,i)=>norm([p[0]*.5,-34,p[2]*.35]));put(g)}
 if(plu){paint('cuello_inv',(x,k)=>{fillAll(x,c);for(const y of[294,314])line(x,[[-120,y],[120,y]],INK,3);if(k=='f')line(x,[[0,250],[0,360]],b,9)},1);const g=fur('Cuello acolchado',7),R=(y,k)=>g.ring(nk.map(p=>[p[0]*k,y+Math.max(0,p[2])*.16,p[2]*k+2]),nw);g.loft([R(278,1.24),R(286,1.42),R(303,1.40),R(330,1.56)],'cuello_inv');put(g.hem(6))}
 if(hooded){flat('capucha_inv',tone(c,.97),.4);const g=fur('Gorro caído',7),n=9,an=i=>lerp(.42,TAU-.42,i/(n-1)),row=(k,y,z,w,off)=>g.ring(Array.from({length:n},(_,i)=>{const a=an(i),f=Math.max(0,-Math.cos(a)),Yy=lerp(338,y,f**.7),p=at(a,lerp(1.3,k,.35+.65*f),Yy,-z*f+(1-f)*10);if(off!=null&&f>0){const u=L.at(L.sect(Math.max(Y[0]+4,Yy),e+off*f),a),l=Math.hypot(p[0],p[2]),h=Math.hypot(u[0],u[2]);if(h>l)return[p[0]*h/l,Yy,p[2]*h/l]}return p}),w||'Chest');
  g.loft([row(1.18,306,0,nw),row(1.75,292,14,nw),row(2.2,334,36,0,16),row(1.9,Y[1]+4,30,0,34),row(1.2,Y[1]+40,4,0,6)],'capucha_inv',{open:true});put(g.hem(5));
  if(par){const q=fur('Piel del gorro caído',8);roll(q,Array.from({length:n},(_,i)=>{const a=an(i),f=Math.max(0,-Math.cos(a));return at(a,lerp(1.5,1.68,f),lerp(336,304,f**.7),-10*f+(1-f)*18)}),21,18,nw,'piel_inv');put(q)}}
 if(pel||pie){const g=fur('Cinto',7);g.plain=0;strip('cinto_inv',x=>{const q=pel?tone(c,.55):b;x.fillStyle=q;x.fillRect(0,0,1,1);line(x,[[0,.12],[1,.12]],tone(q,1.5),.06);line(x,[[0,.88],[1,.88]],tone(q,.6),.08)},3,1);const y=pel?hem-13:Y[4]-12,k=e+(pel?14:6);g.loft([y,y+30].map((q,i)=>g.ring(L.sect(q,k+(pel?4+i*5:0)),L.wt(q))),null,{strip:'cinto_inv'});g.hem(4);flat('hebilla_inv','#d8b25a',.2);const p=L.at(L.sect(y+15,k+2),0);g.disc([p[0],y+15,p[2]+(pel?15:4)],19,18,8,L.wt(y),'hebilla_inv',{n:6,bevel:.7});put(g)}
 // a second skin over the shoulders
 if(pie&&!/^capucha/.test(s.armor.helmet)){const q=mantle(X,'piel_inv',{k:.55,e:14,zig:13,name:'Piel de los hombros'});put(q.hem(6))}}

// ---- caps. Called from helmet(), which has set the base colours: casco is the cloth, casco2 the fur or trim, casco3 the detail
export function warmHat(X,g,d){const{s,B,Y,paint,flat,strip,put}=X,a={...s.armor,...s.armor.helmetColors},t=a.helmet,c=a.color,c2=a.color2,c3=a.color3,HP=B.hp,PR=y=>[[10,.42],[24,.62],[44,.80],[70,.92],[100,.99],[150,1.02],[215,1.0],[262,.95],[300,.90]].reduce((r,q,i,l)=>i&&y>l[i-1][0]?y>=q[0]?q[1]:lerp(l[i-1][1],q[1],(y-l[i-1][0])/(q[0]-l[i-1][0])):r,.42);
 paint('casco_p',pelaje(c2,15),1.4);d.plain=1;g.plain=t!='capucha_piel';
 // a cap over the hair whose lower edge follows edge(|angle|)
 const cap=(o)=>{const N=18,R=o.t.map(q=>g.ring(Array.from({length:N},(_,i)=>{const an=i/N*TAU,u=an>Math.PI?an-TAU:an,E=o.edge(Math.abs(u)),y=o.mid?q<=o.q?lerp(o.top,o.mid,q/o.q):lerp(o.mid,Math.max(o.mid+4,E),(q-o.q)/(1-o.q)):lerp(o.top,E,q),k=(o.pr||PR)(y),C=Math.cos(u);return HP([Math.sin(u)*o.w*k,y,C*(C>0?o.f:o.b)*k-3])}),'Head'));g.loft(R,o.strip?null:'casco',o.strip?{strip:o.strip,v:o.t}:{});g.cap(R[0],'casco');X.cap={w:o.w,f:o.f,b:o.b,top:o.top+8,pr:PR,edge:o.edge};return R};
 // band standing out around the head: rows of [height, how far out], by angle
 const band=(q,rows,ch,o={})=>{const N=o.n||18;q.loft(rows.map(([y,e])=>q.ring(Array.from({length:N},(_,i)=>{const u=i/N*TAU,z=o.zig&&i%2?o.zig:0,C=Math.cos(u),dy=o.dy?o.dy(u):0;return HP([Math.sin(u)*(114+e+z),y+dy,C*((C>0?136:136)+e+z)-3])}),'Head')),o.strip?null:ch,o.strip?{strip:ch}:{})};
 const tejido=(n,col,f,N=54)=>strip(n,x=>{x.save();x.scale(1/1080,1/300);x.fillStyle=col;x.fillRect(0,0,1080,300);f?.(x);for(let q=0;q<=1080;q+=1080/N)line(x,[[q,0],[q,300]],seam(col),2.4);x.restore()},8,2);
 const ball=(p,r,ch)=>d.solid(()=>{const R=[-.82,-.35,.25,.78].map(v=>d.ring(Array.from({length:8},(_,i)=>{const q=i/8*TAU,k=Math.sqrt(1-v*v)*r*(i%2?1.08:.94);return[p[0]+Math.sin(q)*k,p[1]+v*r,p[2]+Math.cos(q)*k]}),'Head'));d.loft(R,ch);d.cap(R[0],ch);d.cap(R[3],ch,true)});
 const KH=B.spec.head,own=f=>paint('casco',(x,k)=>{fillAll(x,c);x.save();x.translate(0,291*(1-KH)+0);x.scale(KH,KH);f(x,k);x.restore()},1.5);
 const knit=(x,y0,y1,w=11)=>{for(let q=-330;q<330;q+=w)line(x,[[q*.94,y0],[q,y1]],seam(c),2.2)};
 if(t=='gorro_lana'){own(x=>{knit(x,-60,140,15);for(let y=30;y<80;y+=24)line(x,[[-200,y],[200,y]],dkOf(c),3)});tejido('casco_v',c2,null,72);tejido('gorro_t',c,x=>{for(const y of[90,165,240])line(x,[[0,y],[1080,y]],shadow(c),4)});
  cap({top:6,w:115,f:137,b:137,edge:u=>lerp(120,138,smooth(.6,1.8,u)),t:[0,.14,.38,.7,1],strip:'gorro_t'});band(d,[[84,8],[90,13],[122,13],[130,6]],'casco_v',{strip:1,dy:u=>-8*Math.cos(u)+6});paint('casco_b',pelaje(c3,13),1.6);const p=HP([0,-20,-4]);ball(p,31,'casco_b')}
 if(t=='gorro_orejeras'){own(x=>knit(x,-60,300,15));tejido('gorro_t',c,x=>{for(const[y,h]of[[70,7],[126,46],[182,7]])line(x,[[0,y],[1080,y]],c2,h);for(let q=0;q<1080;q+=45)poly(x,[[q+22,106],[q+36,126],[q+22,146],[q+8,126]],c3);for(const y of[103,149])line(x,[[0,y],[1080,y]],INK,2.4);line(x,[[0,290],[1080,290]],c2,14)});
  cap({top:8,w:116,f:138,b:138,edge:u=>u<.85?122:u<1.95?lerp(122,250,Math.sin(clamp((u-.85)/1.1,0,1)*Math.PI)**.6):lerp(150,176,smooth(1.95,2.6,u)),t:[0,.12,.3,.6,.8,1],mid:122,q:.6,strip:'gorro_t'});g.line(6,'casco_i');
  flat('casco_t',c2,.4);flat('casco_t2',c3,.4);both(q=>{const p=HP([q*110,240,8]),w=pp=>{const k=smooth(270,350,pp[1])*.75;return{Head:1-k,Chest:k}},z=Math.max(34,B.D.neck[1]+30);d.blade([{p:[p[0],p[1]-6,p[2]],w:6,t:5},{p:[p[0]+q*1,p[1]+42,p[2]+z*.55],w:8,t:7},{p:[p[0]-q*5,p[1]+92,p[2]+z+18],w:7,t:7},{p:[p[0]-q*7,p[1]+132,p[2]+z+32],w:7,t:6}],w,'casco_t',{side:[1,0,0]});d.blade([{p:[p[0]-q*7,p[1]+130,p[2]+z+32],w:7,t:7},{p:[p[0]-q*7,p[1]+144,p[2]+z+34],w:11,t:10},{p:[p[0]-q*8,p[1]+170,p[2]+z+36],w:13,t:11}],w,'casco_t2',{side:[1,0,0],sides:6})});paint('casco_b',pelaje(c3,13),1.6);ball(HP([0,-14,-4]),25,'casco_b')}
 if(t=='gorro_ruso'){own(x=>{line(x,[[0,-60],[0,300]],seam(c),3.4);line(x,[[-330,70],[330,70]],seam(c),3)});cap({top:12,w:117,f:139,b:139,pr:y=>y<16?.70:y<40?.90:PR(Math.max(y,80)),edge:()=>128,t:[0,.16,.5,1]});
  // flap turned up over the forehead, and the two that keep the ears warm with the nape between them
  const f=Object.assign(new Shape('Orejeras de piel',{layer:11,mat:'tela'}),{plain:1}),N=13,arc=(a0,a1,R)=>f.loft(R.map(([y,e,dr])=>f.ring(Array.from({length:N},(_,i)=>{const u=lerp(a0,a1,i/(N-1)),C=Math.cos(u),ed=dr?dr(u,i):0;return HP([Math.sin(u)*(114+e),y+ed,C*(136+e)-3])}),'Head')),'casco_p',{open:true});
  const z=(u,i)=>i%2?5:-4;arc(-.92,.92,[[126,5],[116,19],[66,23,z],[52,12,z]]);const lobe=u=>{const v=Math.abs(u-Math.PI);return 96*smooth(1.0,1.45,v)*(1-smooth(2.05,2.34,v))};arc(.88,TAU-.88,[[92,8],[108,17],[150,19,u=>lobe(u)*.45],[178,13,(u,i)=>lobe(u)+z(u,i)]]);f.hem(6);put(f);
  const p=HP([0,88,162]);d.disc([p[0],p[1],p[2]+3],11,11,7,'Head','casco3',{n:6,bevel:.7})}
 if(t=='gorro_piel'){own(x=>{for(let i=-3;i<4;i++)line(x,[[i*8,-60],[i*46,130]],seam(c),3.4);});cap({top:-34,w:117,f:139,b:139,edge:()=>116,t:[0,.16,.4,.7,1],pr:y=>lerp(.18,1,smooth(-70,74,y))});X.cap.top=30;
  band(d,[[70,2],[76,22],[98,32],[122,25],[134,4]],'casco_p',{n:20,zig:5,dy:u=>-6*Math.cos(u)+4});const p=HP([0,-38,-3]);d.disc([p[0],p[1],p[2]],12,12,14,'Head','casco3',{n:6,bevel:.7});const q=HP([0,93,166]);d.blade([{p:[q[0],q[1]-15,q[2]+2],w:2,t:2},{p:[q[0],q[1],q[2]+4],w:11,t:5},{p:[q[0],q[1]+16,q[2]+2],w:2,t:2}],'Head','casco3',{side:[1,0,0]})}
 if(t=='capucha_piel'){paint('casco',(x,k)=>{fillAll(x,c);mir(x,()=>{line(x,[[70,60],[104,180],[80,320]],shadow(c),5);line(x,[[30,330],[110,400]],shadow(c),4)});if(k=='b')line(x,[[0,20],[0,330]],seam(c),3)},1);
  const R=[[112,92,68,318,60],[104,116,40,326,86],[50,128,18,334,102],[-20,130,8,336,104],[-90,114,20,334,90],[-142,72,72,326,56],[-168,26,140,318,30]],id=hood(g,B,R,'casco',{lean:12});X.cap={w:117,f:134,b:142,top:26,pr:PR,edge:q=>lerp(96,345,smooth(.7,1,q))};g.line(6,'casco_i');
  const P=id[0].map(i=>g.px[i]),W0=id[0].map(i=>g.W[i]);roll(d,P.map(p=>[p[0]*1.05,p[1]-4,p[2]+3]),19,15,(p,k)=>W0[k],'casco_p',(p,i)=>[p[0]*.6,(p[1]-HP([0,190,0])[1])*.9,-26]);
  put(mantle(X,'casco',{k:.9,e:WARM.includes(s.outer.type)?26:s.armor.chest!='ninguno'||s.outer.type!='ninguno'?12:0,name:'Esclavina'}).hem(5))}}
const dkOf=c=>shadow(c);

// ---- mittens: one bag for the four fingers and another for the thumb. They follow the same bones as the fingers inside, which are not drawn
export function mittens(X,a){const{B,L,put,paint,flat}=X,J=B.joints,c=a.color,c2=a.color2;paint('manopla',x=>{fillAll(x,c);mir(x,()=>{const p=J.FingersL;line(x,[[p[0]-60,p[1]-8],[p[0]+60,p[1]-8]],seam(c),3)})},1.4);paint('manopla_p',pelaje(c2,13),1.4);
 const g=new Shape('manoplas',{layer:4,mat:'tela'}),q2=new Shape('Vuelta de las manoplas',{layer:4,mat:'tela'}),sub=(p,q)=>p.map((v,i)=>v-q[i]);
 for(const S of'LR'){const H=J['Hand'+S],K=FINGERS.map(f=>J[f+S]),F=FINGERS.map(f=>J[f+'Tip'+S]),E=FINGERS.map(f=>J[f+'End'+S]||F[FINGERS.indexOf(f)]),mean=l=>l.reduce((q,p)=>q.map((v,i)=>v+p[i]/l.length),[0,0,0]),mk=mean(K),mf=mean(F),me=mean(E),d=norm(sub(mk,H)),tip=me.map((v,i)=>v+d[i]*Math.hypot(...sub(me,mf))*1.25),hz=(Math.max(...K.map(p=>p[2]))-Math.min(...K.map(p=>p[2])))/2,m=S=='L'?1:-1,u=[-d[1],d[0],0],w0=hz+13,z0=mk[2];
  const wt=(p,near,far,k)=>{/* every column follows the finger that lies under it */const q=[...K.keys()].sort((i,j)=>Math.abs(K[i][2]-p[2])-Math.abs(K[j][2]-p[2])),[i,j]=q,di=Math.abs(K[i][2]-p[2]),dj=Math.abs(K[j][2]-p[2]),r=clamp(dj/(di+dj||1),.5,1),o={};for(const[f,v]of[[FINGERS[i],r],[FINGERS[j],1-r]]){if(v<.02)continue;const n=near(f),l=far(f);o[n]=(o[n]||0)+v*(1-k);o[l]=(o[l]||0)+v*k}for(const f in o)if(o[f]<.001)delete o[f];return o};
  const ell=(o,w,h,W)=>g.ring(Array.from({length:10},(_,i)=>{const q=i/10*TAU,C=Math.cos(q),Z=Math.sin(q);return[o[0]+u[0]*C*h,o[1]+u[1]*C*h,z0+Z*w]}),W),mix=(p,q,k)=>lerpP(p,q,k),Ha='Hand'+S,t=B.D.mano?.t||1,h=18*t;
  const R=[ell(mix(H,mk,-.10),w0*.80,h*1.02,Ha),ell(mix(H,mk,.42),w0*1.0,h*1.12,Ha),ell(mk,w0*1.04,h*1.08,p=>wt(p,()=>Ha,f=>f+S,.5)),ell(mf,w0*.98,h*.98,p=>wt(p,f=>f+S,f=>f+'Tip'+S,.5)),ell(me,w0*.80,h*.86,p=>wt(p,f=>f+'Tip'+S,f=>f+(J['End']?'End':'Tip')+S,.5)),ell(tip,w0*.52,h*.58,p=>wt(p,f=>f+'Tip'+S,f=>f+'Tip'+S,0))];
  g.solid(()=>{g.loft(R,'manopla',{tag:{mano:1}});g.cap(R[0],'manopla');g.cap(R.at(-1),'manopla',true)});
  const T=J['Thumb'+S],V=J['ThumbTip'+S],q=sub(V,T),Q=T.map((v,i)=>v+q[i]*1.95),tz=[0,0,1];g.blade([{p:lerpP(T,V,-.15),w:9,t:9},{p:lerpP(T,V,.45),w:14,t:14},{p:V,w:14.5,t:14},{p:lerpP(V,Q,.75),w:12,t:12},{p:Q,w:6,t:6}],(p,k)=>k<2?{['Thumb'+S]:.7,[Ha]:.3}:k==2?{['Thumb'+S]:.5,['ThumbTip'+S]:.5}:'ThumbTip'+S,'manopla',{side:u,sides:6});
  // cuff of fur, over the sleeve; a coat with fur at the wrist already closes the gap
  if(!/^(pelliza|zamarra|chaqueta_pieles)$/.test(X.s.outer.type))q2.loft([[4.75,16],[4.95,25],[5.35,26],[5.75,13]].map(([k,e])=>q2.ring(L.arm(S,k,e+(X.s.outer.type!='ninguno'?7:0)),L.armW(S,k))),'manopla_p',{flip:S=='R'})}
 g.plain=q2.plain=1;put(g);if(q2.F.length)put(q2.hem(3));B.part.F=B.part.F.filter(F=>F.tag?.z!='mano')}
