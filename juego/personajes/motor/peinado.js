// peinado.js — one head of hair, and what is done with it. The locks are made once: where each one grows, how long and how thick it is.
// A state only says which way they go. A lock is always walked from its root for its own length, so nothing is ever longer, shorter or new.
import {lerpP} from './kit.js';
import {add,sub,mul,norm,cross,clamp,lerp,smooth,rng} from './mesh.js';
export const ESTADOS=['peinado','suelto','dormir'];
export const HERS=/^(delgada|curvy|reloj|esbelta|atleta|voluptuosa)$/;
export const QUIET=Symbol('quiet');
// root: column round the head (3 left ear, 6 nape) and height; w half width; b 0 middle of the back, 1 beside the ear; s side; row 0 = crown
const ROOTS=[[58,[2.35,3.3,4.3,5.3,6],31],[108,[2.72,3.7,4.7,5.6],30],[162,[2.95,4.0,5.05,6],29],[218,[3.85,5.0],26]];
export function mechones(h){const R=rng((h.seed||1)*104729),len=h.length??.5,out=[];
 ROOTS.forEach(([y,C,w],row)=>C.forEach(c=>{for(const s of c==6?[1]:[1,-1]){const b=clamp((6-c)/3.3);
  // hangs to the same rounded hem whatever its root, and no two tips alike
  const hem=(430+len*330)*(1-.17*b*b)-row*26-R()*22;out.push({c:s>0?c:12-c,y,row,s,b,w:w*(.94+R()*.12),ph:b*1.5+row*.9,L:hem-y+(1-y/240)*34+18})}}));return out}
const path=(f,L,ds=7)=>{/* f(u) walks without end; the lock stops when its length is spent */const P=[f(0)];let d=0;P[0].d=0;for(let u=ds;u<4000&&d<L;u+=ds){const q=f(u),e=Math.hypot(...sub(q.p,P.at(-1).p));if(d+e>=L){const k=(L-d)/e;P.push({p:lerpP(P.at(-1).p,q.p,k),n:q.n,u,d:L});break}d+=e;q.d=d;q.u=u;P.push(q)}return P};
const pick=(P,at)=>at.map(d=>{let i=1;while(i<P.length-1&&P[i].d<d)i++;const a=P[i-1],b=P[i],k=clamp((d-a.d)/Math.max(1e-6,b.d-a.d));return{p:lerpP(a.p,b.p,k),n:norm(lerpP(a.n,b.n,k)),d}});
const tab=(t,x)=>{for(let i=1;i<t.length;i++)if(x<=t[i][0])return lerp(t[i-1][1],t[i][1],(x-t[i-1][0])/(t[i][0]-t[i-1][0]));return t.at(-1)[1]};
// the six styles that only this head of hair can wear, and those that lift it off the nape
export const NUEVOS=['corona','dos_trenzas','pegada','medio_chongo','burbujas','rastas'],ALTOS=/^(cola_alta|coletas_altas|chongo|dos_chongos|chongo_trenza|pompones|corona|burbujas|rastas)$/;
const near=(c,to)=>{while(c-to>6)c-=12;while(c-to<-6)c+=12;return c},along=(P,u)=>{const i=clamp(u/4,0,P.length-1.001),j=Math.floor(i),a=P[j],b=P[j+1],k=i-j;return{p:lerpP(a.p,b.p,k),t:norm(lerpP(a.t,b.t,k)),n:norm(lerpP(a.n,b.n,k))}};
// k: what buildHair knows of this head and this back
export function peinar(g,h,k){const{surf,earE,outN,strand,tie,backAt,rest,front,soon,hang,E,zB,zF,lean}=k,M=mechones(h),wave=h.wave??.35,flare=h.flare??.4,st=h.estado,T=st=='peinado'?h.tied:'nada',rope=h.tied=='rastas',sm=u=>{u=clamp(u);return u*u*(3-2*u)};g.mechones=M;
 const skin=(c,y,e)=>surf(c,y,Math.max(e,earE(c,y)*.85+3)),lay=m=>E+4+(3-m.row)*5,col=m=>m.c>6?12-m.c:m.c;
 const put=(m,P,o={})=>{if(rope&&!o.half){for(const q of[-1,1])put(m,P,{...o,half:q});return}const n=rope?(lean?9:10)-(st=='suelto'?1:0)-(h.bajo?1:0):o.n||13,a=o.at&&!rope?o.at(P):Array.from({length:n+1},(_,i)=>m.L*i/n),Q=pick(P,a);m.visto=P.at(-1).d;strand(Q.map((q,i)=>{const t=q.d/m.L;let p=q.p;if(rope){const a=Q[Math.max(0,i-1)].p,b=Q[Math.min(Q.length-1,i+1)].p,S=norm(cross(sub(b,a),q.n));p=add(p,add(mul(S,o.half*m.w*lerp(.30,.44,t)*(1+.25*Math.sin(t*7+m.ph*3))),mul(q.n,o.half*m.w*.10)))}return{p,n:q.n,d:q.d+m.y*.6,w:Math.max(.3,m.w*(rope?/* a lock that stays rolled up, tied or loose */.30*(i%2?1.12:.9)*tab([[0,.5],[.06,1],[.94,.95],[1,.5]],t):(o.w?o.w(q.d,t):1)*tab([[0,.12],[.07,.7],[.16,1],[.62,1.05],[.84,.8],[.94,.42],[1,.005]],t)))}}),{roll:rope?0:.26*m.s*(m.row%2?-1:1),ridge:rope?1.5:o.ridge??.32,depth:rope?.9:o.depth??.3,ink:rope?1.5:o.ink??.45,wt:o.wt,free:rope||o.free,lock:m.lock??=M.indexOf(m)+1,under:o.under})};
 // how far the dressed figure stands out behind, or in front
 const wide=(f,pick_,x,y,w)=>{let z=null;for(const q of[-w,0,w])for(const v of[-14,2]){const r=f(x+q,y+v);if(Math.abs(r)<900)z=z==null?r:pick_(z,r)}return z};
 const behind=(x,y,w=0)=>{const z=backAt(x,Math.max(y,300)),r=rest&&y>290?wide(rest,Math.min,x,y,w):null;return r==null?z:Math.min(z,r)};
 const before=(x,y,w=0)=>{const r=front&&y>290?wide(front,Math.max,x,y,w):null;return r==null?-60:r};
 // ---- loose: down the back, resting on shoulders and blouse
 const loose=m=>{const X=(86+flare*66)*Math.sin(m.b*1.42)*m.s,c1=6-m.s*m.b*2.62,e=lay(m);let low=1e3;
  return path(u=>{const y=m.y+u*.99,c=lerp(m.c>6&&m.s>0?m.c-12:m.c,c1,sm((y-m.y)/(214-m.y+30))),q=skin(c,Math.min(y,214),lerp(E+1,e+6,sm(u/70)));let p=[q[0],y,q[2]];
   if(y>186){const k1=sm((y-190-24*m.b)/(140-30*m.b)),A=(4+wave*26)*sm((y-215)/160)*(1-.3*m.b),s=(y-200)/(250-wave*60)*2*Math.PI+m.ph,x=X*lerp(.84,1,sm((y-300)/150))+A*Math.sin(s);let z=Math.min(behind(x,y,m.w*1.05)-17-(3-m.row)*7,lerp(zB+10,-24,m.b*m.b)-(3-m.row)*4);/* once pushed out it hangs from there */if(y>330){low=Math.min(z,low+.35);z=low}else low=z;p=[lerp(q[0],x,k1),y,lerp(q[2],z,k1)-A*.3*Math.max(0,Math.cos(s))*k1]}
   const a=m.b*1.42*m.s;return{p,n:norm(lerpP(outN(p,y),[Math.sin(a),0,-Math.cos(a)],sm((y-150)/120)))}},m.L)},fall=L=>{for(const m of L)put(m,loose(m),{wt:soon,under:m.row>1})};
 // ---- the line a bundle follows: it leaves the tie one way, gives in to its weight and rests on what it meets
 const ease=(P,n0)=>{for(let k=0;k<6;k++)for(let i=1;i<P.length-1;i++)P[i]=mul(add(P[i-1],add(P[i],P[i+1])),1/3);const out=[P[0]];/* even steps of four */let d=0;for(let i=1;i<P.length;i++){let a=out.at(-1),v=sub(P[i],a),l=Math.hypot(...v);while(l>=4){a=add(a,mul(v,4/l));out.push(a);v=sub(P[i],a);l=Math.hypot(...v)}}
  return out.map((p,i)=>{const t=norm(sub(out[Math.min(out.length-1,i+1)],out[Math.max(0,i-1)])),r=n0(p,i*4,t);return{p,t,n:norm(sub(r,mul(t,t[0]*r[0]+t[1]*r[1]+t[2]*r[2])))}})};
 const hangs=(B,d0,o={})=>{const P=[B],w=o.w||34,gap=o.gap??22,fr=o.front;let d=norm(d0),p=B;for(let i=0;i<230;i++){d=norm(add(mul(d,1-(o.g||.10)),[0,o.g||.10,0]));p=add(p,mul(d,4));if(o.x!=null)p[0]+=(o.x-p[0])*.05;
   let lim=fr?-1e3:1e3;for(const v of[0,14,28,44]){const y=p[1]+v;if(y<(fr?286:292))continue;lim=fr?Math.max(lim,before(p[0],y,w*.7)+gap-v*.5):Math.min(lim,behind(p[0],y,w*.8)-gap+v*.5)}
   if(fr?p[2]<lim:p[2]>lim)p[2]=fr?Math.min(lim,p[2]+7):Math.max(lim,p[2]-7);else if(Math.abs(lim)<900)/* and comes back to rest on it */p[2]+=(lim-p[2])*(o.hug??.055);P.push([...p])}
  return ease(P,(q,u,t)=>{const s=o.side?[o.side*.5,0,fr?1:-1]:[0,0,fr?1:-1];return lerpP(norm([q[0],0,q[2]*.5+(fr?1:-1)*20]),norm(s),sm(u/80))})};
 // ---- combed over the skull to a point, and on from there
 const combed=(m,c1,y1,after,o={})=>{const c0=near(m.c,c1),c2=c1+clamp((c0-c1)*.07,-.22,.22),y2=y1+clamp((m.y-y1)*.06,-6,6),a=Math.max(46,Math.hypot((c0-c1)*40,y1-m.y));
  return Object.assign(u=>{const t=clamp(u/a);if(t<1){const c=lerp(c0,c2,sm(t)*.35+t*.65),y=lerp(m.y,y2,Math.pow(t,1.15)),p=skin(c,y,lerp(E+1,lerp(E+3+(3-m.row)*3,E+5,sm((t-.5)/.5)),sm(t/.3))),q=after(0),j=sm((t-.72)/.28);return{p:lerpP(p,q.p,j),n:norm(lerpP(outN(p,y),q.n,j))}}return after(u-a)},{a})};
 const put3=(q,S,x,z)=>add(q.p,add(mul(S,x),mul(q.n,z))),seat=(c,y,e)=>{const p=surf(c,y,e);return{p,n:outN(p,y)}};
 // a tail; cuts: bubbles between one tie and the next
 const cola=(L,c,y,o={})=>{const{p:B,n}=seat(c,y,E+(o.e??4)),P=hangs(B,add(mul(n,o.out??1),[0,o.up??-.2,0]),o),R=Math.sqrt(L.length/28)*(rope?1.75:1)*(o.r||1),bub=o.cuts;let end=1e9;const X=new Map();
  const place=(m,i)=>{const a=clamp((near(m.c,c)-c)/2.6,-1,1),b=clamp((y-m.y)/90,-1,1)*.9+((i%3)-1)*.25,r=Math.hypot(a,b)||1;return[a/Math.max(1,r),b/Math.max(1,r)]};
  L.forEach((m,i)=>{const[x,z]=place(m,i),A=bub?0:(2+wave*15)*(rope?.35:1),f=combed(m,c,y,v=>{const q=along(P,v),S=norm(cross(q.n,q.t)),u1=v%bub/bub,r=R*(bub&&v<end?lerp(4,35,Math.sin(Math.PI*clamp(u1))**.8):lerp(13,26+flare*16,sm(v/110))*lerp(1,.72,sm((v-330)/260))),s=v/(250-wave*60)*2*Math.PI+m.ph*.5,w=A*sm((v-40)/140);return{p:put3(q,S,x*r*1.25+w*Math.sin(s),z*r*.85+w*.3*Math.cos(s)),n:norm(add(mul(S,x),mul(q.n,z*1.1+.25)))}});X.set(m,[f,z])});
  const P0=L.map(m=>path(X.get(m)[0],m.L));if(bub){/* a few short locks may end inside a bubble */const e=P0.map((q,i)=>L[i].L-(q.find(v=>Math.hypot(...sub(v.p,B))<16)?.d??120)).sort((a,b)=>a-b)[Math.floor(L.length*.62)];end=Math.max(1,Math.floor((e-34)/bub))*bub}
  L.forEach((m,i)=>{const Q=bub?path(X.get(m)[0],m.L):P0[i],fa=X.get(m)[0].a,to=v=>Q.find(q=>(q.u||0)-fa>=v)?.d??m.L,at=d=>(Q.find(q=>q.d>=d)?.u??0)-fa,dN=bub?to(0):(Q.find(v=>Math.hypot(...sub(v.p,B))<16)||Q[Math.floor(Q.length/3)]).d;put(m,Q,{wt:o.front?soon:hang,free:1,n:14,ridge:.42,depth:.36,w:d=>bub?lerp(1,at(d)<end+8?lerp(.20,.9,Math.sin(Math.PI*((at(d)%bub+bub)%bub)/bub)**.7):.7,sm((d-dN+50)/50)):lerp(1,.74,sm((d-80)/90)),under:X.get(m)[1]<-.3,at:bub&&(()=>{const a=[0,.2,.45,.75].map(t=>dN*t);for(let v=0;v<end&&to(v)<m.L-20;v+=bub)a.push(to(v),to(v+bub*.28),to(v+bub*.72));if(to(end)<m.L-20)a.push(to(end),lerp(to(end),m.L,.5));a.push(m.L);return a.filter((d,i)=>!i||d>a[i-1]+1)})})});
  const q0=along(P,3);tie(q0.p,o.tie||17*Math.sqrt(R),q0.t,o.front?soon:undefined);if(bub)for(let v=bub;v<=end;v+=bub){const q=along(P,v);tie(q.p,19,q.t)}};
 // a plait of three parts along any line; join: where on the line each lock comes in; stop: where the line ends and the points are put away under it
 const trenza=(L,P,at,o={})=>{const sz=o.size||1,A=25*sz,lam=134*sz,n=L.length,ord=[...L].sort((a,b)=>near(a.c,at[0])-near(b.c,at[0])||a.row-b.row),part=new Map(ord.map((m,i)=>[m,Math.min(2,Math.floor(i*3/n))])),inB=[0,1,2].map(p=>ord.filter(m=>part.get(m)==p)),J=o.join||(()=>0);let uT=1e9;
  const core=(p,u)=>{const f=u/lam*2*Math.PI+(p-1)*2*Math.PI/3,k1=sm((u+(o.join?60:0))/46),d=lerp(1,.66,sm((u-60)/(o.stop||460)));return{x:lerp((p-1)*9*sz,A*Math.sin(f)*d,k1),z:12*sz*Math.sin(2*f)*k1*d,d}};
  const F=m=>{const p=part.get(m),G=inB[p],i=G.indexOf(m),/* each part lies like a ribbon: three locks on top, the rest under them */r=Math.ceil(G.length/3)||1,j=G.length<4?i-(G.length-1)/2:i%r-(r-1)/2,lv=G.length<4?0:1-Math.floor(i/r),a=i/Math.max(1,G.length)*2*Math.PI+.4,u0=J(m);
   const go=v=>{const u=v+u0,e=o.stop?Math.min(u,uT):u,q=along(P,e),S=norm(cross(q.n,q.t)),c=core(p,Math.min(u,uT)),b=sm((u-uT+30)/40)*(o.stop?0:1),x=c.x+j*8.5*sz*c.d,z=c.z+lv*8*sz*c.d,br=sz*lerp(7,15*(1-.5*sm((u-uT-40)/120)),sm((u-uT)/34)),nn=norm(add(mul(S,(c.x*.014+j*.25)/sz),mul(q.n,lv<0?-1:1)));
     if(o.stop&&u>uT){/* put away */const w=u-uT,t=sm(w/40),y=w/9;return{p:put3(q,S,lerp(x,Math.cos(y+p)*7,t),lerp(z,-7+Math.sin(y+p)*6,t)),n:nn}}
     return{p:put3(q,S,lerp(x,Math.cos(a)*br,b),lerp(z,Math.sin(a)*br*.9,b)),n:norm(lerpP(nn,add(mul(S,Math.cos(a)),mul(q.n,Math.sin(a)+.1)),b))}};
   const q0=o.join?J(m):0,[c1,y1]=o.join?[at[0],o.yAt(q0)]:at;return combed(m,c1,y1,go)};
  const B=m=>along(P,J(m)).p,dn=(m,Q)=>{let d=Q[0].d,b=1e9;for(const q of Q){const e=Math.hypot(...sub(q.p,B(m)));if(e<b-.5){b=e;d=q.d}else if(b<22*sz+8)break}return d},first=L.map(m=>path(F(m),m.L)),D=L.map((m,i)=>dn(m,first[i])),/* how far along the line each one gets: a plait takes about a quarter more hair than its length */ends=L.map((m,i)=>J(m)+(m.L-D[i])*.80).sort((a,b)=>a-b);
  uT=Math.max(50,Math.min(o.stop||1e9,ends[Math.floor(n*(o.join?.35:.55))]-(o.stop?6:46)));
  L.forEach((m,i)=>{const Q=path(F(m),m.L),dN=D[i],bar=Q.find(q=>{const e=q.u-(Q.find(v=>v.d>=dN)||Q[0]).u+J(m);return e>=uT})?.d??m.L;put(m,Q,{wt:o.wt||hang,free:1,ridge:.5,depth:.42,at:()=>{const a=[0,.12,.28,.5,.74,.94].map(t=>dN*t),c=clamp(Math.round((bar-dN)/(24*Math.max(.8,sz))),3,(o.max||13)-(lean?4:0));for(let i=1;i<=c;i++)a.push(dN+(bar-dN)*i/c);if(m.L-bar>8)for(const t of o.stop?[.5,1]:[.35,.7,1])a.push(bar+(m.L-bar)*t);return a},w:d=>sz*lerp(1/sz,d>bar-12&&!o.stop?.5:.44,sm((d-dN+70)/80)),under:false})});
  if(!o.stop){const q=along(P,uT);tie(q.p,15*Math.sqrt(sz),q.t,o.wt)}if(o.tie!==0&&!o.join){const q=along(P,3);tie(q.p,o.tie||17*Math.sqrt(sz),q.t,o.wt)}return uT};
 // a bun: every lock climbs it once with a twist and is put away inside
 const chongo=(L,c,y,r,o={})=>{const{p,n:n0}=seat(c,y,E+2),n=norm(add(n0,[0,o.up??-.25,0])),C=add(p,mul(n,r*.72)),U=norm(cross(n,Math.abs(n[1])>.8?[0,0,1]:[0,1,0])),V=cross(n,U),N=L.length,ang=m=>{const q=skin(near(m.c,c),m.y,E),d=sub(q,p);return Math.atan2(d[0]*V[0]+d[1]*V[1]+d[2]*V[2],d[0]*U[0]+d[1]*U[1]+d[2]*U[2])},ord=[...L].sort((a,b)=>ang(a)-ang(b)),V1=r*3.5,a0=ang(ord[0]);
  ord.forEach((m,i)=>{const f0=a0+i/N*2*Math.PI,f=combed(m,c,y,v=>{const t=clamp(v/V1),th=lerp(2.25,.12,t),f=f0+t*2.0,dir=add(mul(add(mul(U,Math.cos(f)),mul(V,Math.sin(f))),Math.sin(th)),mul(n,Math.cos(th)));if(t<1)return{p:add(C,mul(dir,r*(1+(i%2)*.05))),n:dir};/* inside */const w=v-V1,a=w/(r*.35)+f,q=r*lerp(.12,.42,sm(w/60));return{p:add(C,add(mul(n,r*lerp(1,.1,sm(w/50))),add(mul(U,Math.cos(a)*q),mul(V,Math.sin(a)*q)))),n:dir}});
   const Q=path(f,m.L),dN=(Q.find(q=>Math.hypot(...sub(q.p,C))<r*1.12)||Q[0]).d,e=Math.min(m.L,dN+V1);put(m,Q,{wt:()=>({Head:1}),free:1,ridge:.5,depth:.3,at:()=>[...[0,.16,.36,.6,.84].map(t=>dN*t),...[0,.16,.32,.5,.68,.85,1].map(t=>lerp(dN,e,t)),...(m.L-e>8?[lerp(e,m.L,.5),m.L]:[])],w:d=>lerp(1,Math.sin(Math.PI*clamp((d-dN)/V1*.84+.12))*r*Math.PI/N*1.5/m.w+.05,sm((d-dN+40)/50)),under:false})})};
 // a cloud: every lock rolls over the ball once and hides its point in it
 const pompon=(L,c,y,r)=>{const{p,n:n0}=seat(c,y,E+4),o=norm([n0[0],.08,n0[2]*.6]),C=add(p,mul(o,r*.95)),U=norm(cross(o,[0,1,0])),V=cross(o,U),N=L.length;L.forEach((m,i)=>{const z=1-(i+.5)/N*1.75,a=i*2.39996,k=Math.sqrt(1-z*z),dir=norm(add(mul(o,z),add(mul(U,Math.cos(a)*k),mul(V,Math.sin(a)*k)))),t0=norm(add(sub([0,1,0],mul(dir,dir[1])),mul(cross(dir,o),i%2?.5:-.5))),V1=r*2.5;
   const f=combed(m,c,y,v=>{const t=clamp(v/V1),s=lerp(-1.15,1.25,t),R=r*(.84+.34*Math.sin(Math.PI*t));const q=add(mul(dir,Math.cos(s)*R),mul(t0,Math.sin(s)*R));if(t<1)return{p:lerpP(p,add(C,q),sm(v/24)),n:norm(q)};const w=(v-V1)/(r*.3),e=sm((v-V1)/40);return{p:add(C,lerpP(q,add(mul(dir,Math.cos(w)*r*.35),mul(t0,Math.sin(w)*r*.35)),e)),n:dir}});
   const Q=path(f,m.L),dN=(Q.find(q=>Math.hypot(...sub(q.p,p))<14)||Q[0]).d,e=Math.min(m.L,dN+V1);put(m,Q,{wt:()=>({Head:1}),free:1,ridge:.55,depth:.4,at:()=>[...[0,.2,.5,.8].map(t=>dN*t),...[.06,.2,.36,.52,.68,.84,1].map(t=>lerp(dN,e,t)),...(m.L-e>8?[lerp(e,m.L,.5),m.L]:[])],w:d=>lerp(1,Math.sin(Math.PI*clamp((d-dN)/V1*.86+.1))*r*.62/m.w+.05,sm((d-dN+30)/50)),under:false})});tie(add(p,mul(o,5)),15,o)};
 const side=s=>M.filter(m=>m.c==6?s>0:m.s==s),both=f=>{f(1);f(-1)},C_=(s,c)=>s>0?c:12-c;
 if(st=='suelto'||st=='peinado'&&T=='nada')fall(M);
 if(T=='cola_baja')cola(M,6,258,{w:34});
 if(T=='cola_alta')cola(M,6,112,{e:8,up:-.7,g:.085,w:34,hug:.022});
 if(T=='rastas')h.bajo?cola(M,6,258,{w:40}):cola(M,6,128,{e:8,up:-.4,g:.1,w:40,hug:.022});
 if(T=='burbujas')cola(M,6,150,{e:6,up:-.2,g:.11,cuts:lean?104:88,w:30,hug:.03});
 if(T=='cola_lado')cola(M,C_(1,4.55),262,{x:66,w:34,up:0});
 if(T=='media_cola'){const up=M.filter(m=>m.row<2);cola(up,6,118,{e:20,up:-.2,g:.1,w:30,gap:58});fall(M.filter(m=>m.row>1))}
 if(T=='medio_chongo'){chongo(M.filter(m=>m.row<2),6,84,38,{up:-.5});fall(M.filter(m=>m.row>1))}
 if(T=='coletas_altas')both(s=>cola(side(s),C_(s,4.1),108,{e:8,up:-.5,g:.085,x:s*124,w:26,side:s}));
 if(T=='coletas_bajas')both(s=>cola(side(s),C_(s,3.95),262,{front:1,x:s*80,w:24,side:s,up:.3,out:.5,gap:20}));
 if(T=='chongo')chongo(M,6,88,54);
 if(T=='dos_chongos')both(s=>chongo(side(s),C_(s,4),92,39,{up:-.3}));
 if(T=='pompones')both(s=>pompon(side(s),C_(s,3.95),206,48));
 if(T=='trenza')trenza(M,hangs(seat(6,258,E+4).p,[0,.5,-1],{w:40,gap:30}),[6,258],{});
 if(T=='trenza_lateral')trenza(M,hangs(seat(3.7,262,E+2).p,[.5,.6,.5],{front:1,x:74,w:34,side:1,gap:26}),[3.7,262],{size:.92,wt:soon});
 if(T=='dos_trenzas')both(s=>{const c=C_(s,3.95);trenza(side(s),hangs(seat(c,256,E+4).p,[s*.5,.6,.45],{front:1,x:s*84,w:28,side:s,gap:22}),[c,256],{size:.74,max:13,wt:soon})});
 if(T=='trenzas_frente'){const f=M.filter(m=>m.b>.70);both(s=>{const c=C_(s,2.95);trenza(f.filter(m=>m.s==s),hangs(seat(c,216,E+6).p,[s*.5,.8,.4],{front:1,x:s*76,w:20,side:s,gap:17}),[c,216],{size:.5,max:17,wt:soon})});fall(M.filter(m=>m.b<=.70))}
 // plaited against the skull from the crown, taking in each row as it passes
 if(T=='pegada'){const W0=[];for(let y=70;y<=262;y+=4)W0.push(surf(6,y,E+13));const l=W0.length-1,Q=hangs(W0[l],[0,1,-.35],{w:40,gap:30}).map(q=>q.p),P=ease([...W0,...Q.slice(1)],(p,u)=>p[1]<250?outN(p,p[1]):norm(lerpP(outN(p,250),[0,0,-1],sm((p[1]-250)/50)))),yAt=u=>clamp(along(P,u).p[1],60,262);trenza(M,P,[6,0],{yAt,join:m=>{let u=0;while(yAt(u)<m.y+12&&u<400)u+=4;return u}})}
 // two plaits from behind the ears over the top of the head, one before the other
 if(T=='corona'){const r0=surf(3,150,E)[0],top=150-surf(0,40,E)[1],O=(a,z)=>{const q=[Math.cos(a)*(r0+17),150-Math.sin(a)*(top+19),z];return q};both(s=>{const c=C_(s,4.5),B=seat(c,226,E+6).p,W0=[B],z1=s>0?34:-8;for(let i=1;i<=46;i++){const a=-.55+i/46*(Math.PI+.75),q=O(a,lerp(B[2],z1,sm(i/16))-(a>2.5?(a-2.5)*40:0));q[0]*=s;W0.push(q)}const P=ease(W0,p=>norm([p[0],p[1]-165,p[2]*.35]));trenza(side(s),P,[c,226],{size:.72,stop:(P.length-3)*4,tie:0,max:16,wt:()=>({Head:1})})})}
 // a plait coiled on the crown
 if(T=='chongo_trenza'){const{p,n:n0}=seat(6,92,E+4),n=norm(add(n0,[0,-.35,0])),U=norm(cross(n,[1,0,0])),V=cross(n,U),W0=[];for(let i=0;i<=150;i++){const t=i/150,a=t*2*Math.PI*1.9,r=lerp(40,13,sm((t-.35)/.65));W0.push(add(p,add(mul(n,lerp(12,46,sm(t*1.1))),add(mul(U,-Math.cos(a)*r),mul(V,Math.sin(a)*r)))))}const P=ease(W0,q=>norm(add(sub(q,p),mul(n,6))));trenza(M,P,[6,92],{size:.8,stop:(P.length-3)*4,tie:0,wt:()=>({Head:1})})}
 // ---- asleep on her back: loosened and laid out over the pillow, to both sides of the head. z is the top of the pillow, which the head presses
 if(st=='dormir'){const Z=surf(6,150,E)[2]-12,quiet=()=>({Head:1,[QUIET]:1});g.almohada={z:Z};const S=s=>M.filter(m=>m.s==s||m.c==6&&s>0).sort((a,b)=>a.row+a.b*1.3-(b.row+b.b*1.3));
  /* one fan from ear to ear over the crown; most of it is swept to her left, so the two sides are never a mirror */const L=[...S(1).reverse(),...S(-1)],nL=L.length;
  {L.forEach((m,i)=>{const v=i/(nL-1),o0=v*Math.PI,s=o0<Math.PI/2?1:-1,t=Math.abs(o0-Math.PI/2)/(Math.PI/2),o1=v<.70?lerp(-.12,.62,v/.70):lerp(2.72,3.24,(v-.70)/.30),th0=s>0?o0:Math.PI-o0,turn=s>0?o1-o0:o0-o1,cE=s>0?lerp(5.75,4.1,t):12-lerp(5.75,4.1,t),yE=lerp(70,206,t),a=Math.max(60,Math.hypot((m.c-cE)*45,yE-m.y)),h0=Z+5+(i%4)*5+(3-m.row)*2;let P=null;
    const f=u=>{const k1=clamp(u/a);if(k1<1){const c=lerp(m.c,cE,sm(k1)*.4+k1*.6),y=lerp(m.y,yE,k1),p=skin(c,y,lerp(E+1,E+10,sm(k1/.3)));p[2]=Math.max(p[2],Z+4);return{p,n:outN(p,y)}}
     if(!P){const q=f(a*.999);P={x:q.p[0],y:q.p[1],z:q.p[2],n:q.n,x0:q.p[0],y0:q.p[1],v:0}}/* steps along the pillow, turning little by little */while(P.v<u-a){P.v+=2;const k2=P.v,on=th0+turn*(1-Math.exp(-k2/170)),th=/* it stays on the pillow, clear of the shoulders */lerp(on,Math.cos(on)<0?on:Math.max(on,.12),sm((P.y-215)/85))+(.08+wave*.75)*Math.sin(k2/(260-wave*60)*2*Math.PI+v*2.4)*sm(k2/90);P.x+=Math.cos(th)*2*s;P.y-=Math.sin(th)*2}
     const d=sm((u-a)/95);return{p:[P.x,P.y,lerp(P.z,h0,d)],n:norm(lerpP(P.n,[s*.12,0,1],sm((u-a)/60)))}};
    put(m,path(f,m.L),{wt:quiet,free:1,n:15,ridge:.30,depth:.18,w:d=>lerp(1,1.3,sm((d-120)/120)),under:false})})}}}
