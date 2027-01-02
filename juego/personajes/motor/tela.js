// A cape of threads: 12 threads of 12 points. The first point of each is held by the shoulders, the rest hang, blow and lean on the body.
// Nothing here knows about the screen: it takes the matrices of the bones and gives back points. One body height is 1, so gravity is 9.8/1.7.
export const N=12,K=N*N;const G=-5.8,GAP=.011,SUB=4,STEP=1/60,AN=32,YN=34,{min,max,abs,sqrt,sin,atan2,hypot,PI}=Math;
const mixv=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
// near and alone the threads are worth their time; far away, in a crowd or on a slow phone the cape of bones stays
export const conviene=({dist:d=4,cuantos=1,ms=0}={})=>d<8&&cuantos<=3&&ms<4;
export const puedeHilos=ch=>ch.spec?.race?.type=='humano'&&!/^(nin|adolescen|infan)/.test(ch.spec.body.build)&&ch.spec?.outer?.type=='capa'&&ch.spec.outer.cape=='clasica'&&ch.parts.some(p=>p.name=='Capa');
// walk along a polyline by its length: n points evenly spread
const even=(L,n,f=mixv)=>{const s=[0];for(let i=1;i<L.length;i++)s.push(s[i-1]+dist(L[i].p,L[i-1].p));return Array.from({length:n},(_,k)=>{const q=s.at(-1)*k/(n-1);let i=1;while(i<s.length-1&&s[i]<q)i++;const t=(q-s[i-1])/(s[i]-s[i-1]||1),a=L[i-1],b=L[i],w={};for(const k in a.w)w[k]=a.w[k]*(1-t);for(const k in b.w)w[k]=(w[k]||0)+b.w[k]*t;return{p:f(a.p,b.p,t),x:f(a.x,b.x,t),w}})};
export function hilos(ch){
 const C=ch.parts.find(p=>p.name=='Capa'),J=ch.joints,F=C.F.filter(f=>/^capa_[fb]$/.test(f.chart)&&f.tag.r!=null&&!f.tag.inside&&!f.tag.rim);
 // the drawn cape is read as rows of points; the threads are laid on it
 const grid=[];for(const f of F){const{r,i}=f.tag,[a,b,c,d]=f.f;(grid[r]??=[])[i]=a;grid[r][i+1]=d;(grid[r+1]??=[])[i]=b;grid[r+1][i+1]=c}
 const rows=grid.map(r=>even(r.map(k=>({p:C.P[k],x:C.px[k],w:C.W[k]})),N)),cols=Array.from({length:N},(_,i)=>{const L=rows.map(r=>r[i]),q={};const t=.62,A=L[0],B=L[1];for(const k in A.w)q[k]=A.w[k]*(1-t);for(const k in B.w)q[k]=(q[k]||0)+B.w[k]*t;/* the collar and the hood cover what is above the first point */L[0]={p:mixv(A.p,B.p,t),x:mixv(A.x,B.x,t),w:q};return even(L,N)});
 const R=new Float64Array(K*3),px=[];for(let i=0;i<N;i++)for(let j=0;j<N;j++){const k=i*N+j;R.set(cols[i][j].p,k*3);px[k]=cols[i][j].x}
 const pins=cols.map(c=>{const s=Object.values(c[0].w).reduce((a,b)=>a+b,0);return Object.entries(c[0].w).filter(e=>e[1]>.001).map(([b,w])=>[b,w/s,c[0].p.map((v,k)=>v-J[b][k])])});
 // what holds the cloth together: along the thread, across, in diagonal, and a soft one against sharp folds
 const E=[],P0=k=>[R[k*3],R[k*3+1],R[k*3+2]],/* s: when pulled, c: when squeezed. Cloth gives way when squeezed, that is how it falls in folds */tie=(a,b,s,c=s)=>E.push([a,b,dist(P0(a),P0(b)),s,c]);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=i*N+j;if(j<N-1)tie(k,k+1,1,.6);if(i<N-1)tie(k,k+N,.9,.05);if(i<N-1&&j<N-1){tie(k,k+N+1,.25,.03);tie(k+1,k+N,.25,.03)}if(j<N-2)tie(k,k+2,.05);if(i<N-2)tie(k,k+2*N,.05,.03)}
 const far=new Float64Array(K);for(let i=0;i<N;i++)for(let j=1;j<N;j++)far[i*N+j]=far[i*N+j-1]+dist(P0(i*N+j),P0(i*N+j-1));
 // ---- the body in simple shapes: one turned profile for the trunk, tubes for arms and legs, measured on what is worn
 const yb=J.Hips[1]-.085,yt=J.Neck[1]+.02,T=new Float64Array(AN*YN),cz=.0,tubes=[];
 const tube=(a,b,e=0)=>{const A=J[a],B=b&&J[b]?J[b]:null;if(!A||!B)return;const d=B.map((v,i)=>(v-A[i])*(1+e)),l=d[0]**2+d[1]**2+d[2]**2;tubes.push({b:a,d,l,A,S:[[],[],[],[],[]],r:null})};
 for(const s of'LR'){tube('UpperArm'+s,'Forearm'+s);tube('Forearm'+s,'Hand'+s);tube('Hand'+s,'Fingers'+s,1.1);tube('Thigh'+s,'Shin'+s);tube('Shin'+s,'Foot'+s);tube('Foot'+s,'Toes'+s,.5)}
 const of={};for(const t of tubes)of[t.b]=t;const LIM=/^(UpperArm|Forearm|Hand|Thumb|Finger|Index|Middle|Ring|Pinky|Thigh|Shin|Foot|Toes|Hip|Knee|Elbow|Wrist)/;
 for(const p of ch.parts){if(/^(Capa|Capucha|Cabello|Arma|Escudo|Cola|Ala |Broche)/.test(p.name))continue;for(const f of p.F)for(let u=0;u<4;u++)for(let v=0;v<4;v++){const q=mixv(mixv(p.P[f.f[0]],p.P[f.f[1]],u/3),mixv(p.P[f.f[3]],p.P[f.f[2]],u/3),v/3),w=p.W[f.f[v>1?(u>1?2:3):u>1?1:0]];let m=0,bn='';for(const k in w)if(w[k]>m){m=w[k];bn=k}
   const t=of[bn]||(/^(Hip|Knee)[LR]$/.test(bn)?of[(bn[0]=='H'?'Thigh':'Shin')+bn.at(-1)]:/[LR]$/.test(bn)&&/Finger|Thumb|Index|Middle|Ring|Pinky/.test(bn)?of['Hand'+bn.at(-1)]:/^Skirt/.test(bn)&&q[1]<yb?of[q[0]>0?'ThighL':'ThighR']:null);
   if(t){const x=q[0]-t.A[0],y=q[1]-t.A[1],z=q[2]-t.A[2],s=max(0,min(1,(x*t.d[0]+y*t.d[1]+z*t.d[2])/t.l));t.S[Math.round(s*4)].push(hypot(x-t.d[0]*s,y-t.d[1]*s,z-t.d[2]*s))}
   if(q[1]>yb-.02&&q[1]<yt+.02&&!/^(Forearm|Hand|Thumb|Finger|Shin|Head)/.test(bn)&&!(/^UpperArm/.test(bn)&&m>.75)){const a=Math.round((atan2(q[0],q[2]-cz)/PI+1)*AN/2)%AN,h=Math.round((q[1]-yb)/(yt-yb)*(YN-1));if(h>=0&&h<YN)T[h*AN+a]=max(T[h*AN+a],hypot(q[0],q[2]-cz))}}}
 for(const t of tubes)t.r=t.S.map((s,i)=>{let L=s;for(let d=1;!L.length&&d<5;d++)L=[...(t.S[i-d]||[]),...(t.S[i+d]||[])];if(!L.length)return .02;L.sort((a,b)=>a-b);return L[Math.floor(L.length*.9)]});
 for(let n=0;n<6;n++){const q=T.slice();for(let h=0;h<YN;h++)for(let a=0;a<AN;a++)if(!q[h*AN+a]){const L=[[h,(a+1)%AN],[h,(a+AN-1)%AN],[h-1,a],[h+1,a]].filter(([y])=>y>=0&&y<YN).map(([y,x])=>q[y*AN+x]).filter(Boolean);if(L.length)T[h*AN+a]=L.reduce((s,v)=>s+v,0)/L.length}}
 const trunk=[['Hips',-9,J.Spine[1]+.03],['Spine',J.Spine[1]-.03,J.Chest[1]+.03],['Chest',J.Chest[1]-.03,9]];
 // ---- state
 const P=new Float64Array(K*3),V=new Float64Array(K*3),O=new Float64Array(K*3),use=[...new Set([...pins.flatMap(p=>p.map(x=>x[0])),...tubes.map(t=>t.b),'Hips','Spine','Chest'])],A={},B={},M={};let born=false,acc=0,clock=0;const pinA=new Float64Array(N*3);
 const put=(m,x,y,z,o,k)=>{o[k]=m[0]*x+m[4]*y+m[8]*z+m[12];o[k+1]=m[1]*x+m[5]*y+m[9]*z+m[13];o[k+2]=m[2]*x+m[6]*y+m[10]*z+m[14]};
 const pinTo=(m,o)=>{const q=[0,0,0];for(let i=0;i<N;i++){let x=0,y=0,z=0;for(const[b,w,v]of pins[i]){put(m[b],v[0],v[1],v[2],q,0);x+=q[0]*w;y+=q[1]*w;z+=q[2]*w}o[i*3]=x;o[i*3+1]=y;o[i*3+2]=z}};
 const D=new Float64Array(3);/* how far a point has to move to be out of the body */
 const out=(x,y,z)=>{D[0]=D[1]=D[2]=0;let hit=false;
  for(let i=0;i<3;i++){const[b,lo,hi]=trunk[i],m=M[b],j=J[b],dx=x-m[12],dy=y-m[13],dz=z-m[14],X=m[0]*dx+m[1]*dy+m[2]*dz+j[0],Y=m[4]*dx+m[5]*dy+m[6]*dz+j[1];if(Y<lo||Y>hi||Y<yb||Y>yt)continue;const Z=m[8]*dx+m[9]*dy+m[10]*dz+j[2]-cz,r=sqrt(X*X+Z*Z);if(r>.3||r<1e-5)continue;
   const h=(Y-yb)/(yt-yb)*(YN-1),h0=min(YN-2,h|0),hk=h-h0,a=(atan2(X,Z)/PI+1)*AN/2,a0=(a|0)%AN,a1=(a0+1)%AN,ak=a-(a|0),q=(T[h0*AN+a0]*(1-ak)+T[h0*AN+a1]*ak)*(1-hk)+(T[h0*AN+AN+a0]*(1-ak)+T[h0*AN+AN+a1]*ak)*hk+GAP;if(r>=q)continue;
   const e=min(q-r,.02)/r,ex=X*e,ez=Z*e,wx=m[0]*ex+m[8]*ez,wy=m[1]*ex+m[9]*ez,wz=m[2]*ex+m[10]*ez;D[0]+=wx;D[1]+=wy;D[2]+=wz;x+=wx;y+=wy;z+=wz;hit=true}
  for(let i=0;i<tubes.length;i++){const t=tubes[i],m=M[t.b],d=t.w,ax=x-m[12],ay=y-m[13],az=z-m[14],s=max(0,min(1,(ax*d[0]+ay*d[1]+az*d[2])/t.l)),nx=ax-d[0]*s,ny=ay-d[1]*s,nz=az-d[2]*s,l2=nx*nx+ny*ny+nz*nz,f=s*4,f0=min(3,f|0),r=t.r[f0]+(t.r[f0+1]-t.r[f0])*(f-f0)+GAP;if(l2>=r*r||l2<1e-10)continue;const l=sqrt(l2),e=min(r-l,.02)/l;D[0]+=nx*e;D[1]+=ny*e;D[2]+=nz*e;x+=nx*e;y+=ny*e;z+=nz*e;hit=true}
  if(y<.006){D[1]+=.006-y;hit=true}return hit};
 const sub=(h,air)=>{for(const t of tubes){const m=M[t.b],d=t.d;t.w??=[0,0,0];t.w[0]=m[0]*d[0]+m[4]*d[1]+m[8]*d[2];t.w[1]=m[1]*d[0]+m[5]*d[1]+m[9]*d[2];t.w[2]=m[2]*d[0]+m[6]*d[1]+m[10]*d[2]}
  // the air pushes each square on the side it meets
  for(let i=0;i<N-1;i++)for(let j=0;j<N-1;j++){const a=(i*N+j)*3,b=a+3,c=a+N*3,d=c+3,ux=P[d]-P[a],uy=P[d+1]-P[a+1],uz=P[d+2]-P[a+2],vx=P[c]-P[b],vy=P[c+1]-P[b+1],vz=P[c+2]-P[b+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=sqrt(nx*nx+ny*ny+nz*nz)||1,g=.75+.35*sin(clock*2.3+i*.55-j*.3)+.2*sin(clock*5.1-i*.9),rx=air[0]*g-(V[a]+V[d])*.5,ry=air[1]-(V[a+1]+V[d+1])*.5,rz=air[2]*g-(V[a+2]+V[d+2])*.5,f=(rx*nx+ry*ny+rz*nz)/(l*l)*l*3.1*h/4*100*.02;
   const fx=nx/l*f*.5,fy=ny/l*f*.5,fz=nz/l*f*.5;for(const k of[a,b,c,d]){V[k]+=fx;V[k+1]+=fy;V[k+2]+=fz}}
  const dm=1-.9*h;for(let k=0;k<K;k++){if(k%N==0)continue;const q=k*3;V[q+1]+=G*h;for(let c=q;c<q+3;c++){V[c]*=dm;O[c]=P[c];P[c]+=V[c]*h}}
  for(let it=0;it<3;it++){
   for(let e=0;e<E.length;e++){const c=E[e],a=c[0]*3,b=c[1]*3,x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],l=sqrt(x*x+y*y+z*z)||1e-9,wa=c[0]%N?1:0,wb=c[1]%N?1:0;if(!(wa+wb))continue;const s=(l-c[2])/l*(l>c[2]?c[3]:c[4])/(wa+wb);P[a]+=x*s*wa;P[a+1]+=y*s*wa;P[a+2]+=z*s*wa;P[b]-=x*s*wb;P[b+1]-=y*s*wb;P[b+2]-=z*s*wb}
   for(let i=0;i<N;i++)for(let j=2;j<N;j++){const k=i*N+j,a=i*N*3,b=k*3,x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],l=sqrt(x*x+y*y+z*z),m=far[k]*1.01;if(l>m){const s=m/l;P[b]=P[a]+x*s;P[b+1]=P[a+1]+y*s;P[b+2]=P[a+2]+z*s}}
   if(it<2)continue;
   // the middle of each square leans on the body too: an elbow does not come out between threads
   for(let i=0;i<N-1;i++)for(let j=0;j<N-1;j++){const a=(i*N+j)*3,b=a+3,c=a+N*3,d=c+3;if(out((P[a]+P[b]+P[c]+P[d])/4,(P[a+1]+P[b+1]+P[c+1]+P[d+1])/4,(P[a+2]+P[b+2]+P[c+2]+P[d+2])/4))for(const k of j?[a,b,c,d]:[b,d]){P[k]+=D[0];P[k+1]+=D[1];P[k+2]+=D[2]}}
   for(let k=0;k<K;k++){if(k%N==0)continue;const q=k*3;if(out(P[q],P[q+1],P[q+2])){P[q]+=D[0];P[q+1]+=D[1];P[q+2]+=D[2];/* cloth rubs on what it touches */const f=P[q+1]<.008?.5:.12;O[q]+=(P[q]-O[q])*f;O[q+2]+=(P[q+2]-O[q+2])*f}}}
  for(let k=0;k<K;k++){if(k%N==0)continue;const q=k*3,lim=6;for(let c=q;c<q+3;c++)V[c]=max(-lim,min(lim,(P[c]-O[c])/h))}clock+=h};
 const grab=(get,o)=>{for(const b of use){const m=get(b),t=o[b]??=new Float64Array(16);for(let i=0;i<16;i++)t[i]=m[i]}};
 const S={/* half the steps, for phones */ligero:false,P,px,chart:F,part:C,N,tris:(N-1)*(N-1)*2,far,tubes,
  /* start again: the drawn cape, carried by the chest, and a moment to settle */
  nace(get,air=[0,0,0],t=1.2){grab(get,A);grab(get,B);for(const b of use)M[b]=B[b];const m=B.Chest,j=J.Chest;for(let k=0;k<K;k++)put(m,R[k*3]-j[0],R[k*3+1]-j[1],R[k*3+2]-j[2],P,k*3);V.fill(0);born=true;acc=0;pinTo(B,pinA);for(let i=0;i<N;i++)for(let c=0;c<3;c++)P[i*N*3+c]=pinA[i*3+c];for(let s=0;s<t*60;s++)for(let n=0;n<2;n++)sub(STEP/2,air)},
  /* dt of the screen; the bones travel from where they were to where they are in small steps */
  anda(dt,get,air=[0,0,0]){if(!born||dt>.25)return S.nace(get,air);for(const b of use)A[b].set(B[b]);grab(get,B);const n=max(1,min(SUB*3,Math.round(dt/STEP*(S.ligero?2:SUB)))),h=dt/n;for(let s=1;s<=n;s++){const u=s/n;for(const b of use){const m=M[b]==B[b]||!M[b]?(M[b]=new Float64Array(16)):M[b],a=A[b],c=B[b];for(let i=0;i<16;i++)m[i]=a[i]+(c[i]-a[i])*u}pinTo(M,pinA);for(let i=0;i<N;i++){const q=i*N*3;P[q]=pinA[i*3];P[q+1]=pinA[i*3+1];P[q+2]=pinA[i*3+2]}if(h>1e-6)sub(h,air)}}};
 return S}
// the neck of the classic cape: what sank in the chest or in a collar is lifted on top of it, along a line that goes up and forward
export function cuello(parts){
 const D=[0,.64,.768],T=[],lim=.055;for(const p of parts){if(/^(Capa|Capucha|Cabello|Arma|Escudo|Cola|Ala |Broche|Cordón)/.test(p.name)||/^Cuerpo$/.test(p.name)&&parts.some(q=>q.name=='Torso'))continue;/* a beard or a snout is not a chest */const cab=i=>(p.W?.[i]?.Head||0)+(p.W?.[i]?.Jaw||0)>.5;for(const F of p.F)for(const t of[[0,1,2],[0,2,3]]){if(F.f.every(cab))continue;const[a,b,c]=t.map(k=>p.P[F.f[k]]);if(Math.max(a[1],b[1],c[1])<.66||Math.min(a[1],b[1],c[1])>.86||Math.max(a[2],b[2],c[2])<-.02)continue;const e=b.map((v,i)=>v-a[i]),f=c.map((v,i)=>v-a[i]),h=[D[1]*f[2]-D[2]*f[1],D[2]*f[0],-D[1]*f[0]],d=e[0]*h[0]+e[1]*h[1]+e[2]*h[2];if(abs(d)>1e-9)T.push({a,e,f,h,d})}}
 const need=(q,g)=>{const o=[q[0],q[1]-D[1]*g,q[2]-D[2]*g];let m=0;for(const{a,e,f,h,d}of T){const s=[o[0]-a[0],o[1]-a[1],o[2]-a[2]],u=(s[0]*h[0]+s[1]*h[1]+s[2]*h[2])/d;if(u<0||u>1)continue;const x=s[1]*e[2]-s[2]*e[1],y=s[2]*e[0]-s[0]*e[2],z=s[0]*e[1]-s[1]*e[0],v=(D[1]*y+D[2]*z)/d;if(v<0||u+v>1)continue;const w=(f[0]*x+f[1]*y+f[2]*z)/d;if(w>m&&w<lim+g)m=w}return m};
 for(const[n,g]of[['Capa',.009],['Capucha',.013]]){const p=parts.find(p=>p.name==n);if(!p)continue;const n0=p.P.length/2,pair=n=='Capa',FF=p.F.filter(F=>!F.tag?.rim&&!F.tag?.inside&&(!pair||F.tag?.r<2)&&F.f.reduce((s,i)=>s+p.P[i][2],0)>0);
  for(let it=0;it<7;it++){const mv=new Map();for(const F of FF)for(let a=0;a<5;a++)for(let b=0;b<5;b++){const u=a/4,v=b/4,K=[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v],q=[0,1,2].map(c=>F.f.reduce((s,i,k)=>s+p.P[i][c]*K[k],0)),w=need(q,g);if(w>1e-5)F.f.forEach((i,k)=>{if(K[k]>.12)mv.set(i,max(mv.get(i)||0,w*(it<4?min(1,K[k]*2):1)))})}
   if(!mv.size)break;const go=(i,w)=>{const P=p.P[i];p.P[i]=[P[0],P[1]+D[1]*w,P[2]+D[2]*w]};for(const[i,w]of mv){go(i,w);if(pair)go(i+n0,w)}}
  /* the lining stays under its cloth, whatever pushed it */if(pair){const M=p.P.slice(0,n0).map(()=>[0,0,0]);for(const F of p.F){if(F.tag?.rim||F.tag?.inside)continue;const[A,B,C,E]=F.f.map(i=>p.P[i]),x=[0,1,2].map(c=>C[c]-A[c]),y=[0,1,2].map(c=>E[c]-B[c]),n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];for(const i of F.f)for(let c=0;c<3;c++)M[i][c]+=n[c]}
   for(let i=0;i<n0;i++){const l=hypot(...M[i])||1,n=M[i].map(v=>v/l),q=p.P[i],r=p.P[i+n0];if(n.reduce((a,v,c)=>a+v*(r[c]-q[c]),0)>-.0025)p.P[i+n0]=q.map((v,c)=>v-n[c]*.0037)}}}}
