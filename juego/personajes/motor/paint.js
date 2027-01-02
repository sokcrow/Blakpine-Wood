import {marked} from './marcado.js';
import {EYES,BROWS,FROWN} from './eyes.js';import {irisLayers,coat,browTint} from './ojos.js';import {PRINTS2,pattern2} from './prints.js';
// paint.js — flat 2D painting helpers and the face. Planar charts are painted in sheet pixels, strips in 0..1.
export const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
export const hex=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
export const tone=(c,k,tint=[1,1,1])=>hex(rgb(c).map((v,i)=>k<1?v*k*tint[i]:v+(255-v)*(k-1)));
export const lum=c=>{const[r,g,b]=rgb(c);return(r*.3+g*.59+b*.11)/255};
export const shadow=c=>lum(c)<.22?tone(c,.62):tone(c,.82,[1,.97,.97]);
export const seam=c=>lum(c)<.22?tone(c,1.16):tone(c,.55);
// shade of a skin: warm on natural tones, bluish on grey and blue ones, greenish on green ones
export const shade=(c,k,t)=>{const[r,g,b]=rgb(c);return tone(c,k,b>=r?[t[2],(1+t[2])/2,1]:g>r?[t[1],1,t[2]]:t)};
// the shade of a skin is warm, except on stone: the greyer the skin, the more neutral its shade
export const grey=c=>{const v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),m=Math.max(...v);return m?Math.max(0,1-(m-Math.min(...v))/m/.13):0};
// the shade of the big peoples follows their skin: cool on stone, green on green. The deeper the shade, the more
export const greyish=c=>{const v=rgb(c),q=Math.max(...v);return q-Math.min(...v)<q*.22};
export const hulkTint=(rgb,t)=>{const m=(t[0]+t[1]+t[2])/3,[r,g,b]=rgb,q=Math.max(r,g,b),w=q-Math.min(r,g,b),k=Math.min(1,(1-m)*5),f=g>r*1.05?[.95,1.03,.96]:w<q*.22?[.975,.985,1.03]:null;return f?f.map(v=>m*(1+(v-1)*k)):t};
export const warm=(c,r)=>{const g=grey(c);return r.map(v=>v+(1.0-v)*g*.95)};
export const skinShadow=c=>shade(c,.86-.02*grey(c),warm(c,[1,.93,.9]));
export const INK='#0d0a0c';
export const poly=(x,p,fill)=>{x.beginPath();p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1]));x.closePath();x.fillStyle=fill;x.fill()};
export const line=(x,p,c,w=2.4,close)=>{x.beginPath();p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1]));if(close)x.closePath();x.strokeStyle=c;x.lineWidth=w;x.lineJoin='miter';x.lineCap='butt';x.stroke()};
export const mir=(x,f)=>{f();x.save();x.scale(-1,1);f();x.restore()};
export const fillAll=(x,c)=>{x.fillStyle=c;x.fillRect(-2e3,-2e3,6e3,6e3)};
// leafy branch used for embroidery: from a to b
export function branch(x,a,b,c,s=1){const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);x.save();x.translate(...a);x.rotate(Math.atan2(dy,dx));line(x,Array.from({length:9},(_,i)=>[i/8*L,(i%2?3:-3)*s]),c,4.5*s);
 for(let i=1;i<8;i++){const u=i/8*L,m=i%2?1:-1,k=s*(1.15-i*.06);poly(x,[[u,0],[u+8*k,m*9*k],[u+4*k,m*21*k],[u+15*k,m*17*k],[u+25*k,m*24*k],[u+22*k,m*12*k],[u+13*k,m*2*k]],c)}poly(x,[[L-4,-6*s],[L+16*s,0],[L-4,6*s]],c);x.restore()}
export function lace(x,[a,b,w,h],c){x.save();x.beginPath();x.rect(a,b,w,h);x.clip();for(let i=-h;i<w+h;i+=13){line(x,[[a+i,b],[a+i+h,b+h]],c,1.5);line(x,[[a+i,b],[a+i-h,b+h]],c,1.5)}x.restore()}
// repeating cloth patterns, drawn inside whatever is already painted
// Every motif sits on a grid fixed to the sheet, so neighbouring pieces of cloth line up. With `base` the colours are premixed (no transparency)
const hash=(i,j)=>{const v=Math.sin(i*127.1+j*311.7)*43758.5453;return v-Math.floor(v)};
export const mixc=(a,b,t)=>{const p=rgb(a),q=rgb(b);return hex(p.map((v,i)=>v+(q[i]-v)*t))};
const star=(n,R,r)=>Array.from({length:n*2},(_,i)=>{const a=i*Math.PI/n,q=i%2?r:R;return[Math.sin(a)*q,-Math.cos(a)*q]});
const HEART=[[0,-3],[4,-8],[9,-7],[10,-1],[0,10],[-10,-1],[-9,-7],[-4,-8]],LEAF=[[0,-12],[5,-3],[4,5],[0,10],[-4,5],[-5,-3]];
const CAMO=[[[-30,-8],[-12,-20],[6,-14],[14,-24],[30,-12],[20,2],[28,12],[6,16],[-4,6],[-18,14]],[[-22,-16],[0,-10],[16,-18],[24,0],[8,8],[10,20],[-10,16],[-26,6]]];
export const PRINTS=['liso','rayas','verticales','cuadros','puntos','rombos','zigzag','ondas','corazones','estrellas','flores','hojas','leopardo','cebra','camuflaje','partido','cuartelado','bordado',...PRINTS2];
export function pattern(x,kind,c2,box,k=1,base){const[a,b,w,h]=box,s=26*k;x.save();x.beginPath();x.rect(a,b,w,h);x.clip();
 const put=(p,X,Y,c,r=0,q=k)=>{const u=Math.cos(r)*q,v=Math.sin(r)*q;poly(x,p.map(([m,n])=>[X+m*u-n*v,Y+m*v+n*u]),c)};
 const grid=(sx,sy,f,off=.5)=>{sx*=k;sy*=k;for(let j=Math.floor(b/sy)-1;j*sy<b+h+sy;j++)for(let i=Math.floor(a/sx)-1;i*sx<a+w+sx;i++)f((i+(j&1?off:0))*sx,j*sy,i,j)};
 const mid=base?mixc(base,c2,.5):c2;
 if(kind=='rayas')for(let y=Math.floor(b/s)*s;y<b+h;y+=s){x.fillStyle=c2;x.fillRect(a,y,w,s*.42)}
 if(kind=='partido'||kind=='cuartelado'){const m=440;x.fillStyle=c2;if(kind=='partido')x.fillRect(0,b,a+w,h);else{x.fillRect(0,b,a+w,Math.max(0,m-b));x.fillRect(a,m,-a,Math.max(0,b+h-m))}}
 if(kind=='bordado'){grid(54,54,(X,Y,i,j)=>{put([[0,-13],[5,-5],[13,0],[5,5],[0,13],[-5,5],[-13,0],[-5,-5]],X,Y,c2);put([[0,-3],[3,0],[0,3],[-3,0]],X+27*k,Y,c2)},0)}
 if(kind=='verticales')for(let i=Math.floor(a/s)*s;i<a+w;i+=s){x.fillStyle=c2;x.fillRect(i,b,s*.3,h)}
 if(kind=='cuadros'){const g=s*1.4,l=(o,n)=>{const r=[];for(let v=Math.floor(o/g)*g;v<o+n;v+=g)r.push(v);return r},H=l(b,h),V=l(a,w);if(!base)x.globalAlpha=.5;x.fillStyle=mid;for(const y of H)x.fillRect(a,y,w,s*.6);for(const i of V)x.fillRect(i,b,s*.6,h);if(base){x.fillStyle=mixc(base,c2,.85);for(const y of H)for(const i of V)x.fillRect(i,y,s*.6,s*.6)}}
 if(kind=='puntos')grid(26,26,(X,Y)=>put([[0,-5],[5,0],[0,5],[-5,0]],X,Y,c2));
 if(kind=='rombos'){grid(44,30,(X,Y)=>put([[0,-26],[19,0],[0,26],[-19,0]],X,Y,base?mixc(base,c2,.55):c2));if(base)grid(44,30,(X,Y)=>put([[0,-9],[6,0],[0,9],[-6,0]],X,Y,c2))}
 if(kind=='zigzag')grid(28,26,(X,Y)=>poly(x,[[X,Y],[X+14*k,Y-10*k],[X+28.4*k,Y],[X+28.4*k,Y+8*k],[X+14*k,Y-2*k],[X,Y+8*k]],c2),0);
 if(kind=='ondas')grid(40,24,(X,Y)=>poly(x,[[X,Y],[X+7*k,Y-7*k],[X+14*k,Y-7*k],[X+27*k,Y+6*k],[X+33*k,Y+6*k],[X+40.4*k,Y],[X+40.4*k,Y+6*k],[X+34*k,Y+12*k],[X+26*k,Y+12*k],[X+13*k,Y-1*k],[X+8*k,Y-1*k],[X,Y+6*k]],c2),0);
 if(kind=='corazones')grid(38,32,(X,Y,i,j)=>put(HEART,X,Y,(i+j)&1?mid:c2,(hash(i,j)-.5)*.5,k*.95));
 if(kind=='estrellas')grid(40,34,(X,Y,i,j)=>{put(star(5,11,4.8),X,Y,c2,hash(i,j)*1.2);put([[0,-3],[3,0],[0,3],[-3,0]],X+20*k,Y+2*k,mid)});
 if(kind=='flores')grid(46,40,(X,Y,i,j)=>{const r=hash(i,j)*2;put(LEAF,X+15*k,Y+10*k,base?tone(base,.72):mid,2,k*.9);for(let p=0;p<5;p++)put([[0,-2],[5,-7],[4,-13],[-4,-13],[-5,-7]],X,Y,c2,r+p*Math.PI*.4);put(star(3,4,3.6),X,Y,base?tone(base,.6):tone(c2,.7),r)});
 if(kind=='hojas')grid(36,34,(X,Y,i,j)=>{const r=hash(i,j)*6.3;for(const d of[-.75,0,.75])put(LEAF.map(([m,n])=>[m,n-9]),X,Y,d?mid:c2,r+d,k*.85)});
 if(kind=='leopardo')grid(34,28,(X,Y,i,j)=>{const r=hash(i,j)*6.3,q=k*(.8+hash(j,i)*.35),dx=(hash(i+9,j)-.5)*8*k;put([[-6,-5],[4,-7],[8,1],[2,7],[-7,4]],X+dx,Y,mid,r,q);for(const[p0,d]of[[[[-11,-3],[-8,-10],[1,-12],[2,-7],[-5,-6],[-6,-1]],0],[[[5,-9],[12,-5],[12,3],[7,4],[8,-3],[4,-5]],0],[[[-10,4],[-5,4],[0,8],[8,7],[6,12],[-4,12]],0]])put(p0,X+dx,Y,c2,r,q)});
 if(kind=='cebra')grid(78,24,(X,Y,i,j)=>{const m=hash(i,j)*8-4;poly(x,[[-6,2],[14,-6+m],[34,-1+m],[54,-8],[80,0],[56,1],[36,10+m],[15,4+m]].map(([u,v])=>[X+u*k,Y+v*k]),c2)});
 if(kind=='camuflaje'){grid(70,46,(X,Y,i,j)=>put(CAMO[0],X,Y,mid,(hash(i,j)-.5)*.8,k*1.1));grid(76,58,(X,Y,i,j)=>put(CAMO[1],X+30*k,Y+18*k,c2,(hash(j,i)-.5)*1.4,k*.8))}
 if(PRINTS2.includes(kind))pattern2(x,kind,c2,box,k,base,{poly,line,tone,mixc,hash,star});x.restore()}
// the same print following the body: each patch of skin is painted with the pattern unrolled along its real width, so it does not stretch at the sides
function wrapped(x,kind,c2,base,patches,k){for(const{p,s}of patches)for(const t of[[0,1,2],[0,2,3]]){const[A,B2,C]=t.map(i=>p[i]),[a,b,c]=t.map(i=>[s[i],p[i][1]]),d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(d)<4)continue;
 const f=((B2[0]-A[0])*(c[1]-a[1])-(C[0]-A[0])*(b[1]-a[1]))/d,g=((C[0]-A[0])*(b[0]-a[0])-(B2[0]-A[0])*(c[0]-a[0]))/d;if(Math.abs(f)<.02)continue;
 const cx=(A[0]+B2[0]+C[0])/3,cy=(A[1]+B2[1]+C[1])/3,q=[A,B2,C].map(v=>{const l=Math.hypot(v[0]-cx,v[1]-cy)||1;return[v[0]+(v[0]-cx)/l*1.2,v[1]+(v[1]-cy)/l*1.2]});
 x.save();x.beginPath();q.forEach((v,i)=>x[i?'lineTo':'moveTo'](v[0],v[1]));x.clip();x.transform(f,0,g,1,A[0]-f*a[0]-g*a[1],0);
 const xs=[a,b,c].map(v=>v[0]),ys=[a,b,c].map(v=>v[1]),m=4/Math.min(1,Math.abs(f)),x0=Math.min(...xs)-m,y0=Math.min(...ys)-4;pattern(x,kind,c2,[x0,y0,Math.max(...xs)+m-x0,Math.max(...ys)+4-y0],k,base);x.restore()}}
const clampN=(v,a,b)=>Math.min(b,Math.max(a,v));
// the flat shapes of an iris chosen apart
const pile=(x,f,m,name,q,up)=>{for(const{P,c,T}of irisLayers(name,q,...coat(f,m),{up,m,glow:f.glow,slit:f.slit})){x.fillStyle=c;x.beginPath();for(const t of T||[P.map((_,i)=>i)]){t.forEach((i,k)=>x[k?'lineTo':'moveTo'](...P[i]));x.closePath()}x.fill();if(T){x.strokeStyle=c;x.lineWidth=.12;x.stroke()}}};
const lidAt=(o,X)=>{const N=o.match(/-?[\d.]+/g).map(Number);let u=1e9;for(let i=0;i<N.length;i+=2)if(Math.abs(N[i]-X)<7)u=Math.min(u,N[i+1]);return u};
// the twelve shapes of the second sheet, layer by layer
function eyesNu(x,f,G,{skin,put,ir}){const E=G.nu,P=(d,c)=>{if(d){x.fillStyle=c;x.fill(new Path2D(d))}},s0=f.lashColor||(f.kid?'#4a2c29':'#2b1c19'),soft=tone(skin,.80,[1,.93,.90]),deep=tone(skin,.52,[1,.72,.67]),[X,Y]=G.i;
 for(const m of[1,-1]){x.save();x.scale(m,1);put();P(E.s,soft);P(E.f,deep);P(E.us,soft);P(E.u,deep);
  if(!E.shut){x.save();x.clip(new Path2D(E.o));P(E.o,'#c6afa8');x.save();x.translate(0,4.2);P(E.o,'#efe5dd');x.restore();x.fillStyle='#efe5dd';x.fillRect(0,206,110,30);x.translate(X,Y);x.scale(ir,ir);x.translate(-X,-Y);pile(x,f,m,f.iris||'propio',G.i,lidAt(E.o,X));x.restore();if(f.kid){x.save();x.beginPath();x.rect(0,130,110,Y-130);x.clip();x.strokeStyle=s0;x.lineWidth=3;x.stroke(new Path2D(E.o));x.restore()}}
  if(!f.kid||E.shut)P(E.l,s0);x.restore()}}
// traced eyes: white, iris in five tones, lid, fold. Each side can have its own iris; the lights stay on the same side in both
function eyes(x,f,G,{iris,lash,skin,put,ir,fem}){const P=(d,c)=>{x.fillStyle=c;x.fill(new Path2D(d))},el=([a,b,c,d],s)=>{x.beginPath();x.ellipse(a,b,c,d,0,0,7);x.fillStyle=s;x.fill()},[X,Y,A,B]=G.i;
 for(const m of[1,-1]){const c=m<0&&f.eyeColor2||iris,L=lum(c),t=(k,g)=>tone(c,L<.18?k*1.15:k,g);x.save();x.scale(m,1);put();
  P(fem?G.l:G.c,lash);x.save();x.clip(new Path2D(G.o));x.fillStyle='#c9c6d8';x.fillRect(0,130,110,110);x.save();x.translate(-3.2,7.5);P(G.o,'#fbfafc');x.fillRect(0,205,72,30);x.restore();x.translate(X,Y);x.scale(ir,ir);x.translate(-X,-Y);if(f.iris)pile(x,f,m,f.iris,G.i,lidAt(G.o,X));else{
  el([X,Y,A,B],t(f.glow?.56:.40));x.save();x.beginPath();x.ellipse(X,Y,A-1.7,B-1.7,0,0,7);x.clip();x.fillStyle=c;x.fillRect(0,130,110,110);
  P(G.pale?`M${X-20} 130H${X+20}V${Y-1}Q${X} ${Y+3} ${X-20} ${Y-1}Z`:`M${X-20} 130H${X+20}V${Y+2}Q${X} ${Y-11} ${X-20} ${Y+2}Z`,t(f.glow?.86:G.pale?.76:.66));el([X,Y+B*.66,A*.44,B*.24],t(1.5));x.restore();
  el(f.slit?[G.p[0],G.p[1],G.p[2]*.42,G.p[3]*1.35]:G.p,f.glow?t(f.glow>1?1.62:.60):G.pale?'#fff3d6':t(.28));if(G.ring&&!f.slit&&!f.glow)el([G.p[0],G.p[1],G.p[2]-1.6,G.p[3]-1.6],t(.5));
  for(const h of G.h)if(h)el([m<0?2*X-h[0]:h[0],h[1],h[2],h[3]],'#fff')}x.restore();
  x.strokeStyle=tone(skin,.62,[1,.8,.78]);x.lineWidth=1.5;x.lineCap=x.lineJoin='round';x.stroke(new Path2D(G.f));x.restore()}}
// a small picture of the eyes and brows for a menu
export function look(cv,f,skin){const x=cv.getContext('2d'),k=cv.width/164;x.fillStyle=skin;x.fillRect(0,0,cv.width,cv.height);x.setTransform(k,0,0,k,cv.width/2,-143*k);face(x,{...f,mark:'',freckles:false,blush:false,fw:1,jaw:0},skin);x.setTransform(1,0,0,1,0,0)}
// the face is drawn with curves: thin lids, coloured iris, small nose, short mouth. Inner eye corner at x=21, outer at x=69
export function face(x,f,skin){const sk=skinShadow(skin),lash=f.lashColor||'#17141a',z=f.eyeSize??1,W=f.fw??1,E=(f.earX??82)/W,sq=clamp01(f.jaw??0),fem=f.lashes=='largas'||(f.lashes!='cortas'&&sq<.35);
 const tl={afilado:6,sereno:1,redondo:-1,cansado:-3}[f.eyes]??0,op={afilado:.86,sereno:.92,redondo:1.16,cansado:.66}[f.eyes]??1,P=(d,c)=>{x.fillStyle=c;x.fill(new Path2D(d))},S=(d,c,w)=>{x.strokeStyle=c;x.lineWidth=w;x.lineCap='round';x.lineJoin='round';x.stroke(new Path2D(d))};
 x.save();x.scale(W,1); // the drawing follows the width of the face
 // blush first, under every line
 const bl=f.blush?f.blushStyle=='trazos'?.42:.55:fem&&(!/^(mujer|chica|infante)$/.test(f.lam)||f.lam=='mujer'&&f.eyes!='delineado')?.2:0;if(bl)mir(x,()=>{const g=x.createRadialGradient(0,0,0,0,0,1);const c=rgb(tone(skin,.95,[1,.7,.66])).join(',');g.addColorStop(0,`rgba(${c},${bl})`);g.addColorStop(1,`rgba(${c},0)`);x.save();x.translate(...f.blushStyle=='trazos'?[54,219]:f.lam=='mujer'?[53,221-(f.eyeY||0)*.4]:[53,226]);x.scale(...f.blushStyle=='trazos'?[16.5,11]:f.lam=='mujer'?f.blush?[24,12]:[21,10]:[25,15]);x.fillStyle=g;x.fillRect(-1,-1,2,2);x.restore();/* three soft strokes, as in the sheet of the girls */if(f.blush&&f.blushStyle=='trazos'){x.strokeStyle=tone(skin,.965,[1,.79,.80]);x.lineWidth=1.7;x.lineCap='round';for(const a of[49,55.6,62]){x.beginPath();x.moveTo(a+1.9,215.6);x.lineTo(a-1.9,221.8);x.stroke()}}});
 // where the eye sits: zx, zy scale it around its middle; it never crosses the nose or leaves the face
 const G=EYES[f.eyes],zx=z*(G?.nu&&f.kid?1.2:1)*(f.eyeWidth??1),zy=z*(G?.nu&&f.kid?1.2:1)*(f.eyeHeight??1)*(sq>.35&&!f.own?(G?.93:.9):1),hw=(G?27:32)*zx,ex=clampN(45+(f.eyeSpace??0)*8,Math.min(5+hw,45),Math.max(80.5-hw,Math.min(45,Math.max(5+hw,80.5-hw)))),ey=200-(f.eyeY??0)*8+(G?.nu?{mujer:4,chica:10,infante:20}[f.lam]||0:0),ir=f.irisSize??1,put=()=>{x.translate(ex,ey);x.scale(zx,zy);x.translate(-45,-200)};
 const top=G?G.top:{afilado:183,sereno:182,redondo:176,cansado:189}[f.eyes]??183,bs=f.browSize??1,by=ey+(top-200)*zy-top-(f.browY??0)*8;let side=0;
 if(f.bare);else if(G?.nu)eyesNu(x,f,G,{skin,put,ir});else if(G)eyes(x,f,G,{iris:f.eyeColor,lash,skin,put,ir,fem});else mir(x,()=>{const iris=side++?f.eyeColor2||f.eyeColor:f.eyeColor;x.save();put();const T=y=>+(213-(213-y)*op).toFixed(2),o=T(192)-tl;
  const eye=`M21 ${T(203)}C27 ${T(191)} 40 ${T(185)} 52 ${T(185.5)}C60 ${T(186)} 66 ${o-2} 70 ${o}C69 ${T(203)} 62 211 50 213C38 214 27 211 21 ${T(203)}Z`;
  P(eye,'#fdfafa');x.save();x.clip(new Path2D(eye));P(`M10 170H80V${o+6}C62 ${T(193)} 40 ${T(192)} 16 ${T(206)}Z`,'#cdc6d2');
  const cy=T(199),rx=12.6,ry=15.2;const el=(a,b,c,d,s)=>{x.beginPath();x.ellipse(a,b,c,d,0,0,7);x.fillStyle=s;x.fill()};
  x.translate(45,cy);x.scale(ir,ir);x.translate(-45,-cy);if(f.iris){pile(x,f,side>1?-1:1,f.iris,[45,cy,rx+1.5,ry+1.5],T(186));x.restore()}else{el(45,cy,rx+1.5,ry+1.5,tone(iris,f.glow?.54:.36));el(45,cy,rx,ry,iris);x.save();x.beginPath();x.ellipse(45,cy,rx,ry,0,0,7);x.clip();P(`M25 170H65V${cy-1}C55 ${cy+3} 35 ${cy+3} 25 ${cy-1}Z`,tone(iris,f.glow?.86:.62));el(45,cy+11,9,5.5,tone(iris,1.42));x.restore();
  el(45,cy-1,f.slit?2:4.4,f.slit?10:6,tone(iris,f.glow?f.glow>1?1.6:.60:.24));x.restore();
  el(39.5,cy-5,3.3,2.7,'#fff');el(50.5,cy+6,1.7,1.5,'#fff')}
  // upper lid with its wing
  const k=fem?1:.72;P(`M17 ${T(206.5)}C25 ${T(191)-3*k} 38 ${T(184)-4*k} 52 ${T(184.5)-4*k}C61 ${T(185)-3.6*k} 69 ${o-5*k} ${fem?77:74} ${o-(fem?7:3)}C76 ${o-.5} 73 ${o+1.5} 70.5 ${o+4}C64 ${T(190.5)} 58 ${T(189)} 51 ${T(188.5)}C39 ${T(188)} 28 ${T(193)} 17 ${T(206.5)}Z`,lash);
  if(fem){P(`M62 ${T(186)}L72 ${o-16}L70 ${o-3}Z`,lash);P(`M49 ${T(185)-2}L55 ${T(185)-11}L56 ${T(185)-2}Z`,lash);P(`M71 ${o+1}L77 ${o}L70 ${o+6}Z`,lash);P(`M66 ${T(205)}L71 ${T(208)}L64 ${T(208)}Z`,lash);P(`M59 210L65 216L56 212Z`,lash)}
  S(`M66 ${T(205)}C61 211 53 213.4 44 213.6`,lash,fem?1.7:1.3);
  S(`M27 ${T(185)-6}C36 ${T(180)-6.5} 52 ${T(178)-6} 66 ${o-13}`,tone(skin,.66,[1,.8,.78]),1.5);x.restore()});
 const bc=f.browColor||'#17141a';
 if(f.bare);else if(BROWS[f.brows]){const own=EYES[f.brows].top,d=clampN(top-own,-10,8),c=own-17,k=bs*(1+(zx-1)*.6);for(const m of[1,-1]){x.save();x.scale(m,1);x.translate(ex,clampN(d+by,-26,20)+c);x.scale(k,bs);x.translate(-45,-c);{const nb=EYES[f.brows].nu,bn=nb?browTint(f):bc;P(m<0&&BROWS[f.brows+'_i']||BROWS[f.brows],nb?.brow2?tone(bn,.62):bn);if(nb?.brow2)P(nb.brow2,tone(bn,1.12))}if(FROWN[f.brows]&&(m>0||!BROWS[f.brows+'_i']))S(FROWN[f.brows],tone(skin,.62,[1,.8,.78]),1.4);x.restore()}}
 else mir(x,()=>{x.save();x.translate(ex,clampN((G?clampN(G.top-180,-9,3):0)+by,-26,20)+168);x.scale(bs*(1+(zx-1)*.6),bs);x.translate(-45,-168);
  // brow: thick inside, fading outward
  const b={neutral:[172,167,171],firme:[177,168,167],suave:[168,167,175],alta:[165,159,165]}[f.brows]||[172,167,171],w=lerp1(2.7,4,sq),y=lerp1(0,4,sq);P(`M18 ${b[0]+y+w*.6}C27 ${b[1]+y-w} 48 ${b[1]+y-w-1} 75 ${b[2]+y}C52 ${b[1]+y+1} 34 ${b[1]+y+w*.7} 19 ${b[0]+y+w*1.5}Z`,bc);x.restore()});
 /* the nostrils lie under the tip of the modelled nose, not between the eyes */const n=lerp1(235,239,sq),my=lerp1(253,257,sq)+((f.chinY??291)-291)*.18+(f.mouthY||0),m=tone(skin,.45,[1,.66,.66]);
 /* his nose is modelled and his mouth is one clean line */if(!f.own){P(`M-1 ${n-13}C-5 ${n-6} -7 ${n-1} -5 ${n+1}L0 ${n+3}C-2 ${n-2} -2 ${n-7} -1 ${n-13}Z`,sk);S(`M-4 ${n+1.5}L0 ${n+3.2}`,m,1.5)}
 x.save();x.translate(0,my);x.scale(f.mw??1,1+((f.mw??1)-1)*.55);x.translate(0,-my);
 if(!f.bare)({linea:()=>S(`M-10 ${my}C-4 ${my+.8} 4 ${my+.8} 10 ${my}`,m,1.8),sonrisa:()=>S(`M-15 ${my-3}C-8 ${my+1.6} 8 ${my+1.6} 15 ${my-3}`,m,1.9),seria:()=>S(`M-10 ${my+1.4}C-4 ${my-1.4} 4 ${my-1.4} 10 ${my+1.4}`,m,1.9),abierta:()=>{P(`M-12 ${my-3}C-5 ${my-1.5} 5 ${my-1.5} 12 ${my-3}C9 ${my+9} -9 ${my+9} -12 ${my-3}Z`,'#7d2f35');P(`M-7 ${my+4}C-3 ${my+1.5} 3 ${my+1.5} 7 ${my+4}C4 ${my+7} -4 ${my+7} -7 ${my+4}Z`,'#e08a85');S(`M-12.5 ${my-3}C-5 ${my-1.5} 5 ${my-1.5} 12.5 ${my-3}`,m,1.8)}}[f.mouth]||(()=>{}))();
 if(!f.bare&&f.mouth!='ninguna'&&f.mouth!='abierta'&&!f.own)P(`M-6 ${my+4.5}C-3 ${my+7.5} 3 ${my+7.5} 6 ${my+4.5}Z`,sk);
 x.restore();
 if(f.mark=='lunar'){x.beginPath();x.arc(60,223,2.1,0,7);x.fillStyle=lash;x.fill()}if(f.mark=='cicatriz')S('M-66 172L-50 236',tone(skin,.8,[1,.8,.8]),3.4);if(f.freckles)mir(x,()=>{for(const[a,b]of[[34,226],[42,230],[51,225],[25,231],[59,230]]){x.beginPath();x.arc(a,b,1.5,0,7);x.fillStyle=tone(skin,.78,[1,.86,.8]);x.fill()}});
 // ear hollow
 if(!f.own||f.ear!='humana')mir(x,()=>f.ear=='elfo'?P(`M${E+5} 194L${E+26} 176L${E+50} 152L${E+27} 192L${E+9} 220C${E+13} 208 ${E+10} 200 ${E+5} 194Z`,sk):P(`M${E+5} 192C${E+10} 182 ${E+18} 183 ${E+21} 190C${E+22} 204 ${E+16} 214 ${E+8} 222C${E+11} 208 ${E+9} 200 ${E+5} 192Z`,sk));x.restore()}
const clamp01=v=>Math.max(0,Math.min(1,v)),lerp1=(a,b,t)=>a+(b-a)*t;
// the fold a full chest makes above a low neckline, laid on the form itself (B.dome): a fine bowed line in the middle, a soft shade that
// widens on both sides and a small light on each slope. All of it grows with the bust, and y1 is where the cloth starts
export function cleft(x,y0,y1,B,c,rim){if(B.dome?.her)/* hers is in the mesh */return;if(rim){/* never over the cloth */x.save();x.beginPath();[...rim,[220,150],[-220,150]].forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1]));x.closePath();x.clip();cleft(x,y0,y1,B,c);x.restore();return}const k=B.full,d=B.dome;if(!(k>.04))return;const a=Math.max(y0,d?Math.min(d.y-d.up*(.30+.42*k),y1-(y1-y0)*(.45+.4*k)):y0),h=y1-a;if(h<8)return;const s=skinShadow(c),dk=tone(c,.60,[1,.84,.80]),w=4+10*k,A=x.globalAlpha??1,
  // half the width of the valley, t from its top to the cloth
  half=(t,q)=>w*q*Math.sin(Math.min(1,t*1.15)*Math.PI/2)**1.4,side=(q)=>{const n=8,R=Array.from({length:n+1},(_,i)=>[half(i/n,q),a+h*i/n]);R.at(-1)[1]=y1+2;return[...R,...R.slice().reverse().map(([u,v])=>[-u,v])]};
 for(const[q,o]of[[1.6,.12],[1.36,.13],[1.12,.15],[.9,.17],[.7,.20],[.5,.24],[.32,.30]]){x.globalAlpha=A*o*(.55+.45*k);poly(x,side(q),s)}
 // where both slopes begin to meet the line opens in two short strokes
 x.globalAlpha=A*(.30+.25*k);mir(x,()=>poly(x,[[.2,a+h*.34],[2.4+1.6*k,a+h*.16],[6+7*k,a-2],[3.4+3*k,a+h*.20],[.9,a+h*.44]],s));
 x.globalAlpha=A;const n=8,b=t=>.9*k*Math.sin(t*Math.PI*1.1),g=t=>(.45+1.0*k)*Math.sin(Math.min(1,.12+t*.95)*Math.PI*.62),L=[],R=[];for(let i=0;i<=n;i++){const t=i/n,y=i==n?y1+2:a+h*(.16+.84*t);L.push([b(t)-g(t),y]);R.push([b(t)+g(t),y])}poly(x,[...L,...R.reverse()],dk);
 // light: small, high on the inner slope, and never past the edge of the neckline
 const ly=a+h*.30,lx=Math.min(d?d.x*.56:22,(y1-ly)*.46),r=1.6+2.6*k;if(lx>w*.9){x.globalAlpha=A*(.55+.35*k);mir(x,()=>poly(x,[[lx-r*.5,ly-r*1.9],[lx+r*.7,ly-r*1.2],[lx+r*.8,ly+r*.4],[lx,ly+r*1.7],[lx-r*.8,ly+r*.5]],tone(c,1.10+.5*lum(c),[1,1,1.03])));x.globalAlpha=A}}
// neckline outlines on the front of a top: right half from shoulder to centre
export const NECKS={v:(W,Y)=>[[W+18,290],[W+10,322],[0,Y[1]+30]],v_profundo:(W,Y)=>[[W+26,290],[W+22,326],[0,Y[2]-10]],escote:(W,Y)=>[[W+26,290],[W+24,330],[W+16,lerp1(Y[1],Y[2],.38)],[22,Y[2]-16],[0,Y[2]-14]],cuadrado:(W,Y)=>[[W+22,290],[W+20,lerp1(Y[1],Y[2],.5)],[0,lerp1(Y[1],Y[2],.5)]],corazon:(W,Y)=>[[W+26,290],[W+24,Y[1]-4],[W+8,lerp1(Y[1],Y[2],.26)],[18,lerp1(Y[1],Y[2],.34)],[0,Y[2]-12]]};
export const both=p=>[...p,...p.slice().reverse().filter(q=>q[0]).map(q=>[-q[0],q[1]])];
const skinTones=(c,B)=>B?.skinRgb&&(B.fem||!B.spec.hulk)?(k=>({s:k([.85,.79,.765]),d:k([.72,.63,.60]),p:B.spec.hulk?shade(c,.96,warm(c,[1,.9,.88])):tone(c,.93),h:tone(c,1+.55*lum(c)**2)}))(t=>hex(rgb(c).map((v,i)=>v*hulkTint(B.skinRgb,t)[i]))):({s:skinShadow(c),d:shade(c,.72,warm(c,[1,.9,.86])),p:shade(c,.96,warm(c,[1,.9,.88])),h:tone(c,1+.55*lum(c)**2)});
// the measured man: only collarbones, chest, belly and back are drawn, as wide soft shades with one thin line where the drawing has it.
// Limbs stay clean: their form is in the mesh
const neck_=(x,B,c,s,w)=>poly(x,B.own?.hers?(([a,b])=>[[-a-9,250],[a+9,250],[a+9,b-12],[a,b-2],...B.own.lady?[[a*.62,b+18],[6.4,308],[-6.4,308],[-a*.62,b+18]]:B.own.lam=='infante'?/* a round shade, as low as in the sheet */[[a*.86,b+12],[a*.62,b+22],[a*.32,b+29],[0,b+31],[-a*.32,b+29],[-a*.62,b+22],[-a*.86,b+12]]:[[a*.74,b+19],[4,311],[-4,311],[-a*.74,b+19]],[-a,b-2],[-a-9,b-12]])(B.own.neck):B.own?(([a,b])=>[[-a-9,250],[a+9,250],[a+9,b-9],[a,b],[18*B.own.sq,b+48+(311-b-48)*B.own.sq],[-18*B.own.sq,b+48+(311-b-48)*B.own.sq],[-a,b],[-a-9,b-9]])(B.own.neck):[[-w-3,270],[w+3,270],[w+3,306],[0,322],[-w-3,306]],B.own?.hers?B.skinRgb?hex(rgb(c).map((v,i)=>v*hulkTint(B.skinRgb,[.735,.609,.558])[i])):tone(c,.735,[1,.829,.759]):B.own?B.skinRgb?hex(rgb(c).map((v,i)=>v*hulkTint(B.skinRgb,[.675,.575,.545])[i])):tone(c,.675,[1,.852,.807]):s);
function manSkin(x,f,c,B){const{s,d}=skinTones(c),T=B.D.torso,Y=T.map(r=>r[0]),W=T.map(r=>r[1]),w=B.D.neck[0],L=B.D.leg,A=x.globalAlpha,/* how much each build shows */u=B.D.cut,fat=B.D.belly,ink=(a,g)=>{x.globalAlpha=Math.min(1,A*a);g();x.globalAlpha=A},
  // a shade that fades: the same shape seven times, each one thinner, between an edge and the same edge moved
  soft=(p,q,a)=>{for(const k of[1,.86,.72,.58,.44,.30,.16])ink(a*.42,()=>poly(x,[...p,...q.map((v,i)=>[lerp1(p[i][0],v[0],k),lerp1(p[i][1],v[1],k)]).reverse()],s))};
 const mk=B.D.mark||0,toes=()=>{if(f)mir(x,()=>{const G=L[8];for(const k of[.30,.47,.63,.79])line(x,[[lerp1(G[2],G[0],1-k),1376+Math.abs(k-.7)*14],[lerp1(G[2],G[0],1-k),1400]],d,2.8)})};if(f)neck_(x,B,c,s,w);
 /* the marked man is drawn plane by plane; in a mix, as much as there is of him */if(mk){const q=f?'f':'b',t='#c3a294';marked(x,'torso',q,B,t,mk);marked(x,'pierna',q,B,t,mk);if(f)poly(x,[[-2.4,Y[4]+27],[2.4,Y[4]+27],[1.6,Y[4]+40],[-1.6,Y[4]+40]],d);if(mk>.99){toes();return}x.globalAlpha=A*(1-mk)}
 if(f){
  const y=Y[2]+6,pec=[[3,y-3],[W[2]*.26,y+3],[W[2]*.52,y+2],[W[2]*.76,y-8],[W[2]*.93,y-26],[W[2]*1.02,y-44]];
  mir(x,()=>{// collarbone, and the hollow over it
   ink(.42+.28*u,()=>line(x,[[8,352],[24,346],[W[0]*.62,345],[W[0]*.92,340]],s,3));soft([[12,346],[W[0]*.45,341],[W[0]*.86,337]],[[14,338],[W[0]*.45,331],[W[0]*.84,333]],.22*u);
   // under the chest: thin in the middle, widest towards the side, and it climbs to the armpit
   soft(pec,pec.map(([a,b],i)=>[a+(i>3?-1:0),b+[5,9,13,17,20,14][i]]),.20+.14*u);ink(.25+.30*u,()=>line(x,pec.slice(0,5),s,2.4));
   // edge of the belly from the ribs to the hip, and the line of the groin going into the garment
   soft([[W[3]*.60,Y[3]+2],[W[4]*.60,Y[4]-22],[W[4]*.56,Y[4]+14],[W[5]*.48,Y[5]-8]],[[W[3]*.68,Y[3]+2],[W[4]*.82,Y[4]-22],[W[4]*.76,Y[4]+14],[W[5]*.50,Y[5]-8]],u>1?.24:.10*u*(1-fat));
   soft([[W[5]*.97,Y[5]-42],[W[5]*.70,Y[5]-28],[W[5]*.52,Y[5]+26]],[[W[5]*.99,Y[5]-26],[W[5]*.76,Y[5]-14],[W[5]*.62,Y[5]+26]],.28*Math.min(1.2,u)*(1-fat));
   // hard belly: two shallow bows on each side of the furrow, thin at both ends and apart from every other line, so they never close a square
   if(u>1.2)for(const t of[.20,.52]){const a=lerp1(Y[3]+10,Y[5]-20,t),q=W[4]*.40;soft([[9,a+2],[q*.35,a+5],[q*.7,a+4],[q,a-4]],[[9,a+1],[q*.35,a-6],[q*.7,a-7],[q,a-5]],.34*(u-1))}
   // round belly: a wide shade under it, over the waistband
   if(fat)soft([[0,Y[5]+6],[W[5]*.45,Y[5]+4],[W[5]*.84,Y[5]-8],[W[5]*.99,Y[5]-34]],[[0,Y[5]-14],[W[5]*.42,Y[5]-16],[W[5]*.76,Y[5]-28],[W[5]*.98,Y[5]-38]],.24)});
  ink(.3+.3*u,()=>poly(x,[[-.8,Y[1]-34],[.8,Y[1]-34],[2.6,y-12],[0,y+2],[-2.6,y-12]],s));
  // middle of the belly: one soft furrow, no squares
  if(!fat)for(const k of[1,.55])ink(.26*u,()=>poly(x,[[-1,Y[3]+8],[1,Y[3]+8],[5*k,Y[4]-26],[4*k,Y[4]+22],[-4*k,Y[4]+22],[-5*k,Y[4]-26]],s));
  poly(x,[[-2.6,Y[4]+30],[2.6,Y[4]+30],[1.8,Y[4]+43],[-1.8,Y[4]+43]],d)}
 else{for(const k of[1,.6,.3])ink(.12+.18*u,()=>poly(x,[[-1,Y[0]+4],[1,Y[0]+4],[6*k,Y[1]+30],[7*k,Y[3]+20],[5*k,Y[5]-30],[0,Y[5]-6],[-5*k,Y[5]-30],[-7*k,Y[3]+20],[-6*k,Y[1]+30]],s));
  mir(x,()=>{// shoulder blade: its inner edge and the turn at its foot
   const e=[[26,Y[1]-34],[27,Y[1]+8],[36,Y[1]+40],[60,Y[1]+48],[84,Y[1]+34]];soft(e,e.map(([a,b],i)=>[a+[3,10,11,3,-3][i],b+[2,-2,-12,-15,-4][i]]),.20*u);
   if(u>1.2)soft([[W[2]*.80,Y[2]+6],[W[3]*.70,Y[3]+14],[W[4]*.40,Y[4]+22]],[[W[2]*.90,Y[2]+4],[W[3]*.86,Y[3]+14],[W[4]*.46,Y[4]+26]],.22)})}
 x.globalAlpha=A;toes()}
// arms and hands: shoulder light, blushed elbow, shaded underside, knuckles
export function arms(x,side,c,B,wear){const{s,d,p,h}=skinTones(c,B),A=B.D.arm,H=B.D.hand,at=(i,k)=>[lerp1(A[i][0],A[i][2],k),lerp1(A[i][1],A[i][3],k)],f=side=='f';fillAll(x,c);if(B.D.mark)marked(x,'brazo',side,B,'#c3a294',B.D.mark);
/* the form of her arm is in the mesh and its shade is traced from it: nothing is drawn over it */ if(!B.D.man&&!B.dome?.her&&!(B.spec.youth=='infante'&&!B.spec.before)/* the arm of a child is one clean tone */)mir(x,()=>{poly(x,[at(0,.10),at(1,.10),at(2,.16),at(1,.30),at(0,.34)],h);poly(x,[at(0,.98),at(1,.84),at(2,.86),at(3,.98),at(3,1.2),at(1,1.3)],s);poly(x,[at(4,.96),at(5,1),at(4,1.3)],s);
  // strong peoples: the edge of the shoulder, both heads of the arm and the long muscle of the forearm
  if(B.power){const q=(t,k)=>{const i=Math.floor(t),a=at(i,k),b=at(Math.min(5,i+1),k);return[lerp1(a[0],b[0],t-i),lerp1(a[1],b[1],t-i)]},w=2.4+2.2*B.power;line(x,[q(.45,.92),q(.95,.66),q(1.25,.40),q(1.05,.16)],s,w);if(f){poly(x,[q(1.5,.34),q(2,.30),q(2.6,.44),q(2.1,.44)],s);line(x,[q(2.6,.44),q(2.75,.62),q(2.5,.80)],s,w)}else{line(x,[q(1.3,.52),q(2.1,.50),q(2.5,.44)],s,w);line(x,[q(2.2,.24),q(2.5,.44),q(2.3,.70)],s,w)}line(x,[q(3.15,.30),q(3.7,.44),q(4.4,.52)],s,w)}
  if(f){line(x,[at(3,.72),at(3,.46)],s,3);line(x,[at(5,.1),at(5,.5)],s,2.6)}
  else{poly(x,[at(2,.12),at(3,.02),at(4,.12),at(4,.52),at(3,.62),at(2,.5)],p);line(x,[at(3,.16),at(4,.34),at(3,.54)],d,3)}
 });if(wear?.sleeve)mir(x,()=>{const p=at(5,0),q=at(5,1),l=Math.hypot(q[0]-p[0],q[1]-p[1]),u=[(q[0]-p[0])/l,(q[1]-p[1])/l],v=[-u[1],u[0]].map(e=>u[0]>0?-e:e),P=(a,b)=>[p[0]+u[0]*a+v[0]*b,p[1]+u[1]*a+v[1]*b],c2=wear.color2,sm=lum(wear.color)<.25?tone(wear.color,.7):shadow(wear.color);
  // long swim sleeve: everything above the wrist line, with a stripe down the outside
  x.save();x.beginPath();x.rect(0,-500,900,3000);x.clip();poly(x,[P(-90,0),P(l+90,0),P(l+90,900),P(-90,900)],wear.color);poly(x,[...[0,1,2,3,4,5].map(i=>at(i,-.4)),...[5,4,3,2,1,0].map(i=>at(i,.22))],c2);poly(x,[at(0,1),at(1,.84),at(3,.98),at(3,1.3),at(1,1.4)],sm);line(x,[P(-90,6),P(l+90,6)],sm,5);x.restore()})}
export function skin(x,side,c,B,wear){const{s,d,p,h}=skinTones(c,B),D=B.D,male=!B.fem,T=D.torso,L=D.leg,w=D.neck[0],y=T[2][0],hip=T[5],cr=T[6],strong=/fuerte|musculoso|atletico/.test(B.spec.build)||B.power>.5,f=side=='f',lx=(i,k)=>[lerp1(L[i][0],L[i][2],k),lerp1(L[i][1],L[i][3],k)];fillAll(x,c);if(D.man){manSkin(x,f,c,B);wear?.belly?.(x,side);if(wear)underwear(x,side,c,B,wear);return}
 // sides turn away from the light; the waist gets the widest shade
 mir(x,()=>{poly(x,[[T[2][1]*1.3,y-34],[T[2][1]*.97,y-10],[T[3][1]*.94,T[3][0]],[T[4][1]*.86,T[4][0]+4],[T[5][1]*.97,hip[0]-20],[T[5][1]*1.3,hip[0]]],s);
  // thigh light, inner thigh shade, blushed knee, calf
  poly(x,[lx(0,.34),lx(0,.40),lx(1,.42),lx(1,.32)].map(([a,b],i)=>[a,b+(i<2?14:-30)]),h);poly(x,[[cr[1]*.02,cr[0]+20],lx(0,.80),lx(1,.92),lx(1,1.3),[-4,L[1][1]]],s);
  const ky=L[2][1];if(f){poly(x,[lx(1,.24),lx(1,.74),lx(3,.80),lx(3,.18)].map(([a,b],i)=>[a,b+(i<2?6:-2)]),p);line(x,[[lx(2,.80)[0],ky-14],[lx(2,.70)[0],ky+10],[lx(2,.30)[0],ky+10],[lx(2,.20)[0],ky-14]],d,3);poly(x,[[lx(3,.72)[0],L[3][1]-12],[lx(3,.26)[0],L[3][1]-12],[lx(3,.40)[0],L[3][1]-1],[lx(3,.62)[0],L[3][1]-1]],s);
   poly(x,[lx(4,.34),lx(5,.42),lx(5,.56),lx(4,.50)].map(([a,b],i)=>[a,b+(i==0||i==3?26:-40)]),h);poly(x,[lx(4,.96),lx(4,1.3),lx(5,1.3),lx(5,.84)],s);
   const F=L[7],G=L[8];poly(x,[[F[0]+9,1384],[F[2]-9,1384],[G[2]-9,1400],[G[0]+9,1400]],p);for(const k of[.30,.47,.63,.79])line(x,[[lerp1(G[2],G[0],1-k),1376+Math.abs(k-.7)*14],[lerp1(G[2],G[0],1-k),1400]],d,2.8);line(x,[lx(5,.2),lx(5,.42)].map(([a,b])=>[a,b+8]),s,3)}
  else{line(x,[lx(2,.82),lx(2,.5),lx(2,.2)].map(([a,b],i)=>[a,b+(i==1?6:-6)]),d,3);poly(x,[lx(2,.80),lx(2,.5),lx(2,.2),lx(2,.5)].map(([a,b],i)=>[a,b+[-6,6,-6,17][i]]),s);poly(x,[lx(4,.24),lx(4,.52),lx(4,.92),lx(4,.56)].map(([a,b],i)=>[a,b+[34,58,30,78][i]]),s);line(x,[lx(4,.54),lx(5,.5)].map(([a,b],i)=>[a,b+(i?-20:76)]),s,3);poly(x,[[L[6][0]+8,1376],[L[6][2]-8,1376],[L[8][2]-8,1400],[L[8][0]+8,1400]],p)}});
 if(f){if(B.own)neck_(x,B,c,s,w);else poly(x,[[-w-3,270],[w+3,270],[w+3,308],[0,326],[-w-3,308]],s);
  mir(x,()=>{line(x,[[6,344],[18,338],[T[0][1]*.95,335]],d,3);poly(x,[[20,344],[T[0][1]*.9,341],[T[0][1]*.8,350]],s);poly(x,[[T[0][1]*.72,354],[T[0][1]*1.02,350],[T[1][1]*.98,T[1][0]-14],[T[1][1]*.78,T[1][0]-26]],h)});
  if(male){const e=strong?1:.55;mir(x,()=>{poly(x,[[2,y-6],[T[2][1]*.58,y+3],[T[2][1]*.98,y-26],[T[2][1]*.98,y-10*e],[T[2][1]*.6,y+3+13*e],[2,y+7*e]],s);line(x,[[T[4][1],T[4][0]+22],[T[4][1]*.66,T[4][0]+38],[T[4][1]*.52,hip[0]]],s,4)});line(x,[[0,T[0][0]+20],[0,y-6]],s,3.4);
   if(B.forms?.some(q=>/musculoso|atletico/.test(q[0]))||B.power){/* six blocks with a lit top and a shaded foot */const a=y+26,b=hip[0]-24,W=T[4][1]*.42;line(x,[[0,a-4],[0,b+20]],s,5);mir(x,()=>{for(let i=0;i<3;i++){const u=lerp1(a,b,i/3),v=lerp1(a,b,(i+1)/3),k=1-i*.08;poly(x,[[4,v-7],[W*k,v-13],[W*k+3,v-4],[4,v+1]],s);poly(x,[[7,u+5],[W*k*.6,u+3],[W*k*.5,u+10],[7,u+13]],h);line(x,[[W*k+2,u-4],[W*k+4,v-10]],s,3.4)}for(let i=0;i<3;i++)poly(x,[[T[3][1]*.98,a-6+i*24],[T[3][1]*.62,a+8+i*24],[T[3][1]*.94,a+4+i*24]],s)})}else if(strong){line(x,[[0,y+12],[0,hip[0]-10]],s,3.4);mir(x,()=>{for(const q of[.18,.5])line(x,[[6,lerp1(y,hip[0],q)+10],[T[4][1]*.40,lerp1(y,hip[0],q)+4]],s,3);line(x,[[T[4][1]*.46,y+16],[T[4][1]*.44,T[4][0]+30]],s,3)})}}
  if(B.spec.build=='atleta'||!male&&B.power){const a=y+44,b=hip[0]-22,W=T[4][1]*.40;mir(x,()=>{line(x,[[W*1.05,a-8],[W*.98,T[4][0]],[W*.8,b]],s,3.6);for(const q of[.12,.42])line(x,[[8,lerp1(a,b,q)],[W*.86,lerp1(a,b,q)-5]],s,3)})}
  poly(x,[[-3,T[4][0]+26],[3,T[4][0]+26],[2,T[4][0]+44],[-2,T[4][0]+44]],d);if(!male)line(x,[[0,T[3][0]+22],[0,T[4][0]+10]],s,2.8)}
 else{poly(x,[[-3,T[1][0]],[3,T[1][0]],[5,T[4][0]],[0,hip[0]],[-5,T[4][0]]],s);mir(x,()=>{poly(x,[[14,T[1][0]-18],[46,T[1][0]+20],[36,T[1][0]+66],[36,T[1][0]+24]],s);if(strong)line(x,[[T[3][1]*.8,T[3][0]-20],[T[4][1]*.4,T[4][0]+20]],s,3.4)})}
 wear?.belly?.(x,side);if(wear)underwear(x,side,c,B,wear)}
// row of small angular scallops along a path; d is the side they hang to (1 = down)
export function scallop(x,p,c,d=1,s=13,h=9){for(let i=0;i<p.length-1;i++){const[a,b]=[p[i],p[i+1]],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/s)),u=[(b[0]-a[0])/n,(b[1]-a[1])/n];for(let k=0;k<n;k++){const X=a[0]+u[0]*k,Y=a[1]+u[1]*k;poly(x,[[X,Y-d*2],[X+u[0]*.12,Y+u[1]*.12+d*h*.7],[X+u[0]*.5,Y+u[1]*.5+d*h],[X+u[0]*.88,Y+u[1]*.88+d*h*.7],[X+u[0],Y+u[1]-d*2]],c)}}line(x,p,tone(c,.8),2)}
export function bow(x,X,Y,c,k=1){for(const m of[1,-1])poly(x,[[X,Y-2*k],[X+m*13*k,Y-8*k],[X+m*15*k,Y+5*k],[X,Y+2*k]],c);for(const m of[1,-1])poly(x,[[X,Y],[X+m*3*k,Y+1*k],[X+m*9*k,Y+14*k],[X+m*4*k,Y+13*k]],tone(c,.86));poly(x,[[X-3.5*k,Y-4*k],[X+3.5*k,Y-4*k],[X+3.5*k,Y+4*k],[X-3.5*k,Y+4*k]],tone(c,.72))}
// base clothes painted on the skin: always there when nothing else covers the body. Opaque, with their own pattern, trim and second colour
function underwear(x,side,c,B,u){const T=B.D.torso,L=B.D.leg,f=side=='f',Y=T.map(r=>r[0]),col=u.color,c2=u.color2||tone(col,1.3),wd=lum(col)<.25?tone(col,.7):shadow(col),k=T[1][1],yb=Y[3]+(B.fem?8:6),X=300,edges=[],bows=[];
 const cloth=(p,fill=col,pat=1)=>{poly(x,p,fill);x.save();x.beginPath();p.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[0],q[1]));x.clip();if(pat&&u.pattern&&u.pattern!='liso')wrapped(x,u.pattern,c2,fill,B.patches[side],/leopardo|cebra|camuflaje|flores|corazones|estrellas|hojas/.test(u.pattern)?1.02:.72);if(pat&&u.detail=='encaje')lace(x,[-320,300,640,700],wd);x.restore()};
 let t=u.top;if(t=='auto')t=B.fem?'deportivo':'';const one=/enterizo|olimpico/.test(t);
 // ---- lower piece
 let b=one&&u.bottom&&u.bottom!='neopreno'?'clasico':u.bottom;if(b){const hi=b=='retro',yw=one?Y[3]:b=='bikini'?Y[5]-14:b=='clasico'?Y[4]+58:hi?Y[4]+22:Y[5]-6,hem={short:Y[6]+66,retro:Y[6]+50,deportivo:Y[6]+58,ciclista:L[1][1]-34,boxer:Y[6]+44,neopreno:L[5][1]-14}[b];
  if(b=='clasico'||b=='bikini'){const o=T[6][1]*1.4;cloth(both([[X,yw],[X,Y[5]+34],[o*.72,Y[5]+40],[f?26:40,Y[6]+18],[0,Y[6]+30]]));for(const m of[1,-1])edges.push([[[m*X,Y[5]+34],[m*o*.72,Y[5]+40],[m*(f?26:40),Y[6]+18]],1])}
  else{cloth([[-X,yw],[X,yw],[X,hem],[-X,hem]]);edges.push([[[-190,hem],[190,hem]],1]);if(b=='ciclista')mir(x,()=>line(x,[[L[0][0]*.82,Y[5]],[L[1][0]*.78,hem]],wd,3))}
  if(hi){mir(x,()=>{line(x,[[T[4][1]*.42,yw],[T[5][1]*.52,Y[5]+10],[T[6][1]*.62,hem]],wd,3);if(f)for(const q of[.2,.42,.64]){const y=lerp1(yw,Y[5]+20,q);poly(x,[[15,y-4],[22,y-4],[22,y+4],[15,y+4]],c2)}})}
  if(b=='neopreno')mir(x,()=>{poly(x,[[T[5][1]*.86,yw],[X,yw],[X,hem],...[4,3,1,0].map(i=>[lerp1(L[i][0],L[i][2],.24),L[i][1]])],c2);line(x,[[8,L[2][1]-26],[L[2][0]*.7,L[2][1]-26]],wd,3);line(x,[[8,L[3][1]+20],[L[2][0]*.7,L[3][1]+20]],wd,3)});
  if(b=='deportivo')mir(x,()=>{poly(x,[[T[5][1]*.93,yw],[T[5][1]*1.5,yw],[L[0][0]*1.5,hem],[L[0][0]*.95,hem]],c2);line(x,[[T[5][1]*.84,yw],[L[0][0]*.87,hem]],c2,5)});
  if(b=='boxer'||b=='deportivo')poly(x,[[-X,yw],[X,yw],[X,yw+20],[-X,yw+20]],b=='boxer'?wd:c2);else if(!one)line(x,[[-X,yw+8],[X,yw+8]],wd,3);
  if(!one){if(b!='boxer'&&b!='deportivo')edges.push([[[-190,yw],[190,yw]],-1]);if(f)bows.push([0,yw+9,.9])}if(f&&b!='clasico'&&b!='bikini'&&!hi&&!B.D.mark)line(x,[[0,yw+40],[0,Y[6]+4]],wd,3)}
 // ---- upper piece
 if(u.neck)cleft(x,Y[1]-14,u.neck,B,c);if(u.straps)mir(x,()=>poly(x,[[k*.58,316],[k*.76,316],[k*.80,Y[2]],[k*.60,Y[2]]],u.straps));
 if(t){let n,E;const strap=(a,b2,y1,y0=316)=>mir(x,()=>poly(x,[[k*a,y0],[k*b2,y0],[k*(b2+.03),y1],[k*a,y1]],col)),end={camiseta:Y[5]-14,retro:Y[4]-14,licra:Y[5]+4}[t]??(one?Y[4]+90:yb);
  const wide=(n,dip,sh)=>{E=both([[k*.62,320],[k*.6,n-dip],[k*.36,n],[0,n]]).filter(q=>q[1]!=320);cloth([[-X,end],[-X,Y[2]-32],[-k*sh,n+8],[-k*.86,320],[-k*.62,320],...E.slice().sort((a,b)=>a[0]-b[0]),[k*.62,320],[k*.86,320],[k*sh,n+8],[X,Y[2]-32],[X,end]])};
  if(t=='deportivo')wide(n=f?392:372,14,.92);
  if(t=='camiseta')wide(n=f?Y[1]-8:366,24,.86);
  if(t=='licra'){n=0;E=[];cloth([[-X,270],[X,270],[X,end],[-X,end]]);x.save();x.beginPath();x.rect(-60,250,120,56);x.clip();fillAll(x,c);x.restore();line(x,[[-70,308],[70,308]],c2,6);if(f){line(x,[[0,310],[0,Y[2]+10]],wd,4);poly(x,[[-4,312],[4,312],[4,326],[-4,326]],c2)}mir(x,()=>{poly(x,[[k*1.02,Y[2]-10],[X,Y[2]-10],[X,end],[T[4][1]*.86,end],[T[4][1]*.74,Y[4]]],c2);line(x,[[k*.98,330],[k*.92,Y[1]+30]],wd,3)})}
  if(t=='retro'||t=='enterizo'){n=f?lerp1(Y[1],Y[2],.28):Y[1]+6;E=[[-k*.66,Y[1]-10],[-k*.40,n-4],[0,n],[k*.40,n-4],[k*.66,Y[1]-10]];cloth([[-X,end],[-X,Y[2]-30],[-k*.9,Y[1]],...E,[k*.9,Y[1]],[X,Y[2]-30],[X,end]]);strap(.64,.86,Y[1]+2);if(t=='retro'&&f)mir(x,()=>line(x,[[k*.34,Y[2]+6],[k*.30,end]],wd,3));if(t=='enterizo')mir(x,()=>line(x,[[k*.62,Y[2]+10],[T[4][1]*.56,Y[4]],[T[5][1]*.62,Y[5]]],c2,5))}
  if(t=='triangulo'){n=Y[2]+4;const a=Y[1]-30;if(f){for(const m of[1,-1]){cloth([[m*1,yb],[m*3,n],[m*k*.44,a],[m*k*.60,a],[m*k*1.02,Y[2]-22],[m*X,Y[2]-6],[m*X,yb]]);poly(x,[[m*k*.46,a+3],[m*k*.58,a+3],[m*30,284],[m*20,284]],col);edges.push([[[m*3,n],[m*k*.44,a]],-1])}cloth([[-6,n],[6,n],[6,yb],[-6,yb]]);E=[]}else{n=Y[2]+2;E=[];cloth([[-X,n],[X,n],[X,yb],[-X,yb]]);bow(x,0,n+6,col,1.1);poly(x,[[-46,292],[46,292],[46,300],[-46,300]],col)}}
  if(/hombro/.test(t)){n=Y[1]-8;E=[[-190,Y[2]-22],[-k*.85,Y[1]+12],[0,Y[1]-16],[k*.42,336],[k*.56,314]];cloth([[-X,end],[-X,Y[2]-22],...E.slice(1),[k*.90,314],[k*.98,Y[1]],[X,Y[2]-32],[X,end]])}
  if(t=='olimpico'){if(f)wide(n=364,22,.86);else{n=Y[1]-6;E=[];cloth([[-X,end],[-X,Y[2]+6],[-k*.56,Y[1]+20],[-k*.36,Y[1]-26],[-k*.80,318],[-k*.54,312],[0,Y[1]-40],[k*.54,312],[k*.80,318],[k*.36,Y[1]-26],[k*.56,Y[1]+20],[X,Y[2]+6],[X,end]])}mir(x,()=>poly(x,[[k*.86,Y[2]-10],[X,Y[2]-10],[X,Y[5]+30],[T[5][1]*.88,Y[5]+30],[T[4][1]*.78,Y[4]]],c2))}
  if(/halter/.test(t)){n=f?352:Y[2]-14;E=f?[[-k*.30,n],[k*.30,n]]:[[-190,n],[190,n]];if(f)cloth([[-X,end],[-X,Y[2]-20],[-k*.80,Y[1]+6],[-k*.34,n],[k*.34,n],[k*.80,Y[1]+6],[X,Y[2]-20],[X,end]]);else cloth([[-X,n],[X,n],[X,end],[-X,end]]);mir(x,()=>poly(x,[[k*.10,f?n+2:300],[k*.34,f?n+2:300],[k*.40,290],[k*.16,290]],col))}
  if(t=='cruzado'){if(f)wide(n=388,14,.92);else{n=Y[2]-22;cloth([[-X,n],[X,n],[X,end],[-X,end]]);for(const m of[1,-1])poly(x,[[m*k*.62,316],[m*k*.86,316],[-m*k*.34,n+3],[-m*k*.62,n+3]],col);E=[]}}
  if(t=='sin_tirantes'){n=f?lerp1(Y[1],Y[2],.30):lerp1(Y[1],Y[2],.55);E=[[-190,n+8],[-k*.96,n+4],[-k*.5,n-4],[0,n+(f?6:0)],[k*.5,n-4],[k*.96,n+4],[190,n+8]];cloth([[-X,yb],[-X,n+8],...E,[X,n+8],[X,yb]])}
  if(t=='clasico'){n=f?lerp1(Y[1],Y[2],.46):Y[2]-10;if(f){E=[[-k*.62,Y[1]-6],[0,n],[k*.62,Y[1]-6]];cloth([[-X,yb],[-X,Y[2]-22],[-k*.86,Y[1]+4],...E,[k*.86,Y[1]+4],[X,Y[2]-22],[X,yb]])}else{E=[[-190,n],[190,n]];cloth([[-X,n],[X,n],[X,yb],[-X,yb]])}strap(.66,.80,f?Y[1]+6:n+4)}
  if(E.length)edges.push([E,-1]);if(!one){line(x,[[-X,end-8],[X,end-8]],wd,3);edges.push([[[-190,end],[190,end]],1])}
  if(f&&B.fem&&!/halter|hombro|olimpico|licra|triangulo/.test(t))cleft(x,Y[1]-14,t=='clasico'?n-9:n,B,c,E.length?E:null);if(f&&n)bows.push([0,n+9,1])}
 // ---- finish
 if(u.detail=='encaje'||u.detail=='ribete')for(const[p,d]of edges)u.detail=='encaje'?scallop(x,p,c2,d):line(x,p,c2,8);
 if(u.detail=='volantes')for(const[p,d]of edges){const q=d<0?p.map(([a,b])=>[a,b-4]):p;scallop(x,q,c2,1,24,24);scallop(x,q,tone(c2,.86),1,24,11)}
 if(u.detail=='monos'){for(const[p]of edges)line(x,p,c2,4);for(const[X0,Y0,z]of bows)bow(x,X0,Y0,c2,z)}}

// one texture for every lock of hair: four lanes of .2 (left edge, ridge, right edge) and a dark lane for the underside.
// v is the distance from the root in thousandths, so the shine of neighbouring locks lines up into one broken band around the head.
export function hairStrip(strip,h,name='mechon'){const c=h.color,L=lum(c),dark=L<.3,mid=dark?tone(c,.66):tone(c,.80,[1,.95,.93]),fine=dark?tone(c,.42):tone(c,.55,[1,.9,.88]),hi=dark?tone(c,1.17+L*.3):tone(c,L>.8?1.75:1.42),hi2=dark?tone(c,1.08+L*.2):tone(c,1.2);
 strip(name,x=>{x.fillStyle=c;x.fillRect(0,0,1,1);
  for(let l=0;l<4;l++){const X=u=>l*.2+u*.2,P=(p,f)=>poly(x,p.map(([u,v])=>[X(u),v/1000]),f),r=(i,a=1)=>((Math.sin(i*12.9+l*78.2)*43758.5)%1+1)%1*a;
   P([[0,0],[1,0],[1,20],[.6,52+r(1,16)],[.35,30],[0,46]],mid);
   // shade that creeps up one edge and between the tips
   for(let v=150;v<1000;v+=150+r(v,50)){const b=(v/150|0)%2;P(b?[[1,v],[1,v+120],[.72,v+150],[.86,v+60]]:[[0,v+20],[0,v+110],[.24,v+140],[.12,v+60]],mid)}
   // saw-tooth shine
   const band=(v0,s,col)=>{const T=[[.04,0],[.13,-26],[.2,-6],[.30,-34],[.40,-8],[.5,-40],[.6,-10],[.72,-30],[.8,-4],[.9,-22],[.97,0]],B=[[.9,26],[.8,6],[.70,38],[.6,10],[.5,48],[.38,12],[.28,34],[.18,8],[.1,22]];P([...T,...B].map(([u,d],i)=>[u,v0+d*s*(.75+r(i,.5))]),col)};
   band(126+(l%2?7:-5),1,hi);for(const v of[330,520,720])P([[.30+r(v,.1),v],[.44,v-34],[.60,v+30+r(v+1,40)],[.48,v+100],[.40,v+40]],hi2);
   for(const[u,a,b,w]of[[.27+r(3,.08),40,230,.05],[.5,250,520,.045],[.22,420,700,.045],[.76,560,860,.045]])P([[u,a],[u+w,(a+b)/2],[u+.02,b],[u-w*.3,(a+b)/2]],fine)}
  x.fillStyle=dark?tone(c,.45):tone(c,.55+.17*Math.max(0,L-.6)/.4,warm(c,[1,.84,.8]));x.fillRect(.81,0,.19,1);
  if(h.tipColor){const y0=h.back=='largo'||h.tied!='nada'?.34:.18,g=x.createLinearGradient(0,y0,0,y0+.17),[a,b,d]=rgb(h.tipColor);g.addColorStop(0,`rgba(${a},${b},${d},0)`);g.addColorStop(1,h.tipColor);x.fillStyle=g;x.fillRect(0,0,1,1)}},6,8)}

// roots painted on the scalp: a jagged hairline with sideburns, a soft shadow under it and a few short strokes
export function hairRoots(x,P,k,c,skin,col){const T=P.at(-1),sh=(d,f)=>{const p=P.map(([a,b])=>[a,b+d]);for(const m of[1,-1])poly(x,[[0,20],...p,[T[0]+60,k=='f'?p.at(-1)[1]:20],[T[0]+60,20]].map(([a,b])=>[a*m,b]),f)};
 const back=(d,f)=>{const p=P.map(([a,b])=>[a,b+d]);for(const m of[1,-1])poly(x,[[0,20],[P[0][0]+60,20],[P[0][0]+60,p[0][1]],...p,[-2,p.at(-1)[1]]].map(([a,b])=>[a*m,b]),f)},go=k=='f'?sh:back;
 if(k=='f')go(7,skinShadow(skin));go(0,col);const s=lum(c)<.3?tone(c,.6):tone(c,.6,[1,.92,.9]);P.forEach(([a,b],i)=>{if(i%2&&(k=='b'?i>7:i<14))for(const m of[1,-1])line(x,[[a*m,b-6],[a*m*.93,b-30-(i%3)*7]],s,1.8)})}
