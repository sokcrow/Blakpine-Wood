// vendas.js — the wrappings of the mummy. Every strip is a slab between two planes cut out of the finished body, face by face, so it goes right round
// a limb and never breaks where one sheet of paint ends and the next begins. Only the loose ends are mesh.
import {Shape,H,FLOOR} from './kit.js';
import {lerp,sub,dot,norm,rng} from './mesh.js';
import {fillAll,tone} from './paint.js';
const SKIN=/^(cuerpo|brazo|cabeza|oreja|mano)/;
// keep what lies on the good side of every plane; `on` marks the edges that a plane cut
function clip(P,planes){let Q=P.map(p=>({...p,on:-1}));planes.forEach((f,n)=>{const v=Q.map(q=>f(q.p)),o=[];for(let i=0;i<Q.length;i++){const j=(i+1)%Q.length,a=Q[i],b=Q[j];if(v[i]>=0)o.push(v[j]>=0?a:{...a});if((v[i]>=0)!=(v[j]>=0)){const t=v[i]/(v[i]-v[j]),m={p:[0,1,2].map(k=>lerp(a.p[k],b.p[k],t)),u:[0,1].map(k=>lerp(a.u[k],b.u[k],t)),on:v[i]>=0?n:a.on};o.push(m)}}Q=o});return Q}
const slab=(f,a,b)=>[p=>f(p)-a,p=>b-f(p)];
// the strips of each part of the body, from the ones underneath to the ones on top: {planes, tone, edge}
function strips(B,X){const r=rng(41),J=B.joints,Z={},c=X.s.skin,T=[tone(c,1),tone(c,.94),tone(c,.985),tone(c,.79,[1,.98,.95])],put=(z,f,a,b,t,w=1)=>(Z[z]=Z[z]||[]).push({f,a,b,c:T[t],w});
 /* many turns, each a little askew; now and then one lies deep and dark */
 const turns=(z,mk,y0,y1,step,lean,deep=.22)=>{const L=[];for(let y=y0;y<y1;y+=step*(.75+r()*.5))L.push(y);const order=L.map((y,i)=>[r(),y,i]).sort((a,b)=>a[0]-b[0]);for(const[q,y,i]of order)put(z,mk((i%2?1:-1)*lean*(.5+r())),y-step*.72,y+step*.72,r()<deep?3:r()*3|0)};
 const tilt=(cx,n=0)=>m=>p=>p[1]-m*(p[0]-cx)-n*m*p[2];
 turns('torso',tilt(0,.3),300,760,27,.24);
 for(const[m,y,w]of[[.62,392,21],[-.62,446,21],[.40,545,20],[-.34,600,21],[.46,655,24]])put('torso',tilt(0)(m),y-w,y+w,0,1.5);
 for(const S of'LR'){const t=J['Thigh'+S],k=J['Shin'+S],f=J['Foot'+S],q=S=='L'?1:-1,cx=y=>y<k[1]?lerp(t[0],k[0],(y-t[1])/(k[1]-t[1])):lerp(k[0],f[0],(y-k[1])/(f[1]-k[1]));const leg=m=>p=>p[1]-m*(p[0]-cx(p[1]))-.25*m*p[2];
  turns('pierna'+S,leg,640,1300,30,.30);for(const[m,y,w]of[[.55*q,770,23],[-.5*q,1075,24],[.42*q,862,17]])put('pierna'+S,leg(m),y-w,y+w,0,1.5);if(S=='L')put('pierna'+S,leg(.1),905,945,0,1.6);
  const foot=m=>p=>(p[1]-1300)*.75+Math.max(0,p[2]+10)*.72-m*(p[0]-f[0]);turns('pierna'+S,foot,14,190,19,.30,.14);
  const u=J['UpperArm'+S],e=J['Forearm'+S],h=J['Hand'+S];const along=(a,b)=>{const d=norm(sub(b,a));return m=>p=>{const v=sub(p,a),l=dot(v,d);return l+m*(v[0]-d[0]*l)+.3*m*(v[2]-d[2]*l)}};
  const A=along(u,e),F=along(e,h),la=Math.hypot(...sub(e,u)),lf=Math.hypot(...sub(h,e));
  turns('alto'+S,A,-80,la+40,25,.30);put('alto'+S,A(.5*q),30,64,0,1.5);turns('bajo'+S,F,-30,lf+30,22,.30);put('bajo'+S,F(.1),14,48,0,1.6);turns('mano'+S,F,lf-30,lf+190,15,.22,.12)}
 const K=B.spec.head,hy=y=>291*(1-K)+K*y;const hd=m=>p=>p[1]-m*p[0]+.12*Math.abs(m)*p[2];turns('cabeza',hd,hy(60),hy(330),21,.22,.16);for(const[m,y,w]of[[-.30,128,15],[.34,150,14],[-.26,252,15],[.2,276,12]])put('cabeza',hd(m),hy(y)-w,hy(y)+w,0,1.4);
 return Z}
export function wrapUp(B,X,charts){const b=B.part,r=p=>p,J=B.joints,Z=strips(B,X),c=X.s.skin,edge=tone(c,.60,[1,.95,.88]),thin=tone(c,.74,[1,.97,.92]),night=X.s.enemy.slit;
 /* the two sides of the head share a sheet: one of them gets its own, so that a strip can cross it */
 for(const F of b.F)if(F.chart=='cabeza_s'&&F.f.reduce((a,i)=>a+b.px[i][0],0)<0)F.chart='cabeza_r';if(charts.cabeza_s)charts.cabeza_r={...charts.cabeza_s};
 const by={};for(const F of b.F){if(!SKIN.test(F.chart))continue;const P=F.f.map((i,k)=>({p:b.px[i],u:F.uv[k]})),m=P.reduce((a,q)=>a+q.p[0],0)/4,y=P.reduce((a,q)=>a+q.p[1],0)/4,S=m>0?'L':'R';let z=F.tag?.z;z=/cabeza|papada|oreja/.test(z)?'cabeza':/pierna|suela/.test(z)?'pierna'+S:z=='brazo'?(y<J['Forearm'+S][1]?'alto':'bajo')+S:z=='mano'||/^mano/.test(F.chart)?'mano'+S:'torso';(by[F.chart]=by[F.chart]||[]).push([P,z])}
 /* the dark slit follows the eyes of this very face, whatever height and size they have; it is asked for when the paint is made */
 let made;const slit=()=>{if(made)return made;const K=B.spec.head,E=B.faceOf?.().eyeAt??200,ey=291*(1-K)+K*E,h=19*K,face=b.F.filter(F=>F.chart=='cabeza_f').flatMap(F=>F.f.map(i=>b.px[i])).filter(p=>Math.abs(p[1]-ey)<22&&Math.abs(p[0])>58*K&&Math.abs(p[0])<84*K),z0=face.length?Math.min(...face.map(p=>p[2]))-14:10;return made=[p=>h-(p[1]-ey),p=>h-(ey-p[1]),p=>(p[2]-z0)*.8-(p[1]-ey),p=>(p[2]-z0)*.8-(ey-p[1])]};
 for(const ch in by){const C=charts[ch];if(!C)continue;const L=by[ch];C.paint=x=>{fillAll(x,tone(c,.79,[1,.98,.95]));
  const fill=(Q,col)=>{if(Q.length<3)return;x.beginPath();Q.forEach((q,i)=>x[i?'lineTo':'moveTo'](...q.u));x.closePath();x.fillStyle=x.strokeStyle=col;x.lineWidth=.7;x.lineJoin='round';x.fill();x.stroke()},cut=(Q,s,w,n)=>{x.strokeStyle=s;x.lineWidth=w;x.lineCap='round';Q.forEach((q,i)=>{if(q.on<0)return;const t=Q[(i+1)%Q.length];if(n(q.p)<.02&&n(t.p)<.02){x.beginPath();x.moveTo(...q.u);x.lineTo(...t.u);x.stroke()}})};
  for(const z of new Set(L.map(l=>l[1]))){const G=L.filter(l=>l[1]==z);for(const s of Z[z]||[]){const E=slab(s.f,s.a,s.b);for(const[P]of G){const v=P.map(q=>s.f(q.p));if(Math.max(...v)<s.a||Math.min(...v)>s.b+6)continue;for(const t of[[0,1,2],[0,2,3]]){const R=t.map(i=>P[i]);/* the shade it throws on the one below */if(s.w>1)fill(clip(R,slab(s.f,s.b-1,s.b+6)),thin);const Q=clip(R,E);if(Q.length<3)continue;fill(Q,s.c);for(const e of E)cut(Q,s.w>1?edge:thin,s.w>1?2:1.5,p=>Math.abs(e(p)))}}}}
  if(/^cabeza_[fsr]/.test(ch)){const E=slit();for(const[P]of L)for(const t of[[0,1,2],[0,2,3]]){const Q=clip(t.map(i=>P[i]),E);fill(Q,night);for(const e of E)cut(Q,edge,2,p=>Math.abs(e(p)))}}}}}
// the loose ends: a strip over the left shoulder, one at the elbow, a knot on the thigh. Each one only where no garment lies over it
export function looseEnds(X){const{s,B,flat,put,cover}=X,J=B.joints,c=s.skin,g=new Shape('Tiras',{layer:9,mat:'tela'}),bare=(...z)=>!z.some(q=>cover.has(q)),arm=s.armor;g.plain=1;flat('tira',tone(c,1));
 /* how far the body comes out around a point: a strip hangs clear of all of it */
 const near=(x,y,back)=>{let m=null;const V=B.part.px;for(const F of B.part.F)for(const t of[[0,1,2],[0,2,3]]){const[a,b,c]=t.map(i=>V[F.f[i]]),D=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(D)<1)continue;for(const X of[x-9,x,x+9]){const u=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/D,v=((b[0]-a[0])*(y-a[1])-(X-a[0])*(b[1]-a[1]))/D;if(u<0||v<0||u+v>1)continue;const z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);if(m==null||(back?z<m:z>m))m=z}}return m??J.UpperArmL[2]+(back?-38:38)};
 const tail=(pts,w,bone,ch='tira',side=[1,0,0])=>g.blade(pts.map(([x,y,z],i)=>({p:[x,y,z],w:w*(i==pts.length-1?.86:1),t:1.6})),bone,ch,{side});
 const u=J.UpperArmL,e=J.ForearmL,t=J.ThighL,k=J.ShinL;
 if(bare('torso','alto','brazo1','brazo')&&arm.shoulders=='ninguno'&&arm.chest=='ninguno'){const x=u[0]-14,top=Math.min(...B.part.px.filter(p=>Math.abs(p[0]-x)<22&&p[1]>u[1]-90).map(p=>p[1]))-5,F=y=>near(x,y,0)+6,K=y=>near(x,y,1)-6,zm=(F(top+24)+K(top+24))/2;
  tail([[x+2,top,zm],[x+3,top+9,F(top+12)-4],[x+5,top+40,F(top+36)],[x+9,top+84,F(top+70)+3],[x+13,top+152,F(top+70)+5]],13,'UpperArmL');tail([[x-17,top+2,zm],[x-18,top+11,F(top+12)-3],[x-21,top+40,F(top+36)+3],[x-26,top+88,F(top+70)+7]],11,'UpperArmL');
  tail([[x-3,top,zm],[x-4,top+10,K(top+12)+3],[x-6,top+44,K(top+40)],[x-7,top+90,K(top+80)-3],[x-3,top+146,K(top+80)-6]],13,'UpperArmL')}
 if(bare('brazo2','brazo3','brazo')&&arm.arms=='ninguno'){const x=lerp(e[0],J.HandL[0],.12)+4,y=lerp(e[1],J.HandL[1],.12)+12;const o=Math.max(...B.part.px.filter(p=>p[0]>0&&Math.abs(p[1]-y)<30&&p[0]<e[0]+70).map(p=>p[0]))+2;tail([[o-4,y-6,e[2]-4],[o+6,y+26,e[2]-10],[o+12,y+86,e[2]-9]],11,'ForearmL','tira',[.5,0,-.85])}
 if(bare('pierna1','pierna2','pierna')&&arm.legs=='ninguno'){const y=925,o=B.part.px.reduce((m,p)=>Math.abs(p[1]-y)<26&&p[0]<200&&p[0]>m?p[0]:m,t[0]+30),z=lerp(t[2],k[2],.7);g.blade([{p:[o-3,y-11,z],w:9,t:6},{p:[o+4,y+1,z],w:11,t:7},{p:[o-2,y+13,z],w:8,t:5}],'ThighL','tira',{side:[0,0,1]});for(const[d,l]of[[12,98],[-9,80]])tail([[o+2,y+2,z+d*.3],[o+17,y+l*.5,z+d*1.3],[o+22+(d>0?8:0),y+l*1.15,z+d*1.9]],11,'ThighL','tira',[.45,0,.9])}
 g.inkW=g.P.map(()=>.55);if(g.F.length)put(g)}
