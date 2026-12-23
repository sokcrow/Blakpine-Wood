// garments.js — clothes are built from the body's own rings, pushed out by layer, so they fit every build and bend with it.
import {Shape,lerpP} from './kit.js';
import {lerp,mixW,clamp,smooth,norm,sub} from './mesh.js';
import {COLS} from './rig.js';
import {ROUND_T,chestAt} from './body.js';
const ease=(p,e,zc)=>{const n=norm([p[0],0,p[2]-zc]);return[p[0]+n[0]*e,p[1],p[2]+n[2]*e]};
// cape: rests on the shoulders, then hangs from its back and from one wing per side
export const capeW=(p,_,wing)=>{const y=p[1],x=Math.abs(p[0]),u=wing===true?1:smooth(48,80,x)*smooth(22,88,Math.atan2(x,-(p[2]+10))*180/Math.PI),S='Cape'+(p[0]>0?'L':'R'),c=smooth(440,700,y),l=smooth(640,960,y),m=smooth(440,620,y),n=smooth(700,960,y);return{Chest:(1-u)*(1-c),Cape:(1-u)*c*(1-l),CapeLow:(1-u)*c*l,[S]:u*(1-m),[S+'Mid']:u*m*(1-n),[S+'Low']:u*m*n}};
export function tailor(B){const T=B.rows.torso,Y=B.D.torso.map(r=>r[0]),WT=B.rows.WT,zc=r=>(r[0][2]+r[6][2])/2*.7;
 const L={};
 L.kx=B.D.arm[0][0]/104;L.hx=B.D.torso[6][1]/123;L.Y=Y;
 L.sect=(y,e=0)=>{let i=0;while(i<5&&Y[i+1]<y)i++;const t=clamp((y-Y[i])/(Y[i+1]-Y[i])),r=(i==2?chestAt(T[2],T[3],t,+B.fem):T[i].map((p,c)=>lerpP(p,T[i+1][c],t))).map(q=>{q[1]=y;return q}),z=zc(r);return r.map(p=>ease(p,e,z))};
 L.wt=y=>{let i=0;while(i<5&&Y[i+1]<y)i++;return mixW(WT[i],WT[i+1],clamp((y-Y[i])/(Y[i+1]-Y[i])))};
 // point on a 12-sided ring at angle a (0 front, PI/2 left)
 L.at=(r,a)=>{const z=zc(r);let best=null,d=-1;const dx=Math.sin(a),dz=Math.cos(a);for(let i=0;i<12;i++){const p=r[i],q=r[(i+1)%12],ax=p[0],az=p[2]-z,bx=q[0]-ax,bz=q[2]-z-az,den=dx*bz-dz*bx;if(Math.abs(den)<1e-9)continue;const s=(ax*bz-az*bx)/den,u=(ax*dz-az*dx)/den;if(s>0&&u>=-1e-6&&u<=1+1e-6&&s>d){d=s;best=[dx*s,lerp(p[1],q[1],u),dz*s+z]}}return best||r[0]};
 const arm=(s,t,e)=>{const A=[...B.rows.arm[s],...B.rows.hand[s]],i=clamp(Math.floor(t),0,6),f=t-i,r=A[i].map((p,k)=>lerpP(p,A[i+1][k],f)),c=r.reduce((a,p)=>a.map((v,j)=>v+p[j]/8),[0,0,0]);return r.map(p=>{const d=sub(p,c),l=Math.hypot(...d)||1;return p.map((v,j)=>v+d[j]/l*e)})};
 const armW=(s,t)=>{const i=clamp(Math.floor(t),0,6);return mixW(B.rows.wa[s][i],B.rows.wa[s][i+1],t-i)};
 const leg=(s,t,e,h=0)=>{const A=B.rows.leg[s],i=clamp(Math.floor(t),0,7),f=t-i,r=A[i].map((p,k)=>lerpP(p,A[i+1][k],f)),c=r.reduce((a,p)=>a.map((v,j)=>v+p[j]/8),[0,0,0]),m=s=='L'?1:-1;return r.map(p=>{const dx=p[0]-c[0],dz=p[2]-c[2],l=Math.hypot(dx,dz)||1;return[m*Math.max(1.2,m*(p[0]+dx/l*e)),p[1]+h,p[2]+dz/l*e]})};
 const legW=(s,t)=>{const i=clamp(Math.floor(t),0,7);return mixW(B.rows.wl[s][i],B.rows.wl[s][i+1],t-i)};
 L.arm=arm;L.leg=leg;L.legW=legW;L.armW=armW;
 // hanging cloth: hips -> thighs as it goes down; keeps still in the middle
 // four cloth bones: front/back x left/right
 const CO=Object.entries(COLS).sort((a,b)=>a[1]-b[1]),panel=p=>{const a=Math.atan2(p[0],p[2])*180/Math.PI;let i=CO.findIndex(c=>c[1]>a);if(i<0)i=0;const A=CO[(i+CO.length-1)%CO.length],Z=CO[i],g=(Z[1]-A[1]+360)%360,t=smooth(0,1,((a-A[1]+360)%360)/g),l=smooth(860,1110,p[1]);return{[A[0]]:(1-t)*(1-l),[Z[0]]:t*(1-l),[A[0]+'Low']:(1-t)*l,[Z[0]+'Low']:t*l}};
 L.hang=(k=.75)=>p=>mixW({Hips:1},panel(p),smooth(Y[5]-20,Y[6]+55,p[1])*Math.min(1,k*1.25+smooth(800,1000,p[1])));
 L.back=(k=.4)=>p=>{const h=mixW({Hips:1},panel(p),smooth(Y[5]-20,Y[6]+170,p[1])*Math.min(1,k*2.2));return p[1]<Y[5]?mixW(L.wt(Math.max(p[1],Y[0])),h,smooth(Y[4],Y[5],p[1])):h};
 L.SLEEVE={ninguna:null,corta:[[0,5],[1,9],[1.7,12]],codo:[[0,5],[1,9],[2,11],[3,12],[4,14]],recta:[[0,5],[1,7],[2,7],[3,7],[4,7],[5,7]],farol:[[0,8],[1,15],[2,21],[3,24],[4,27],[4.6,50],[4.9,15]],trompeta:[[0,6],[1,8],[2,10],[3,13],[3.6,20],[4.3,44],[4.79,62]],campana:[[0,9],[1,13],[2,17],[3,20],[4,25],[4.72,46]],remangada:[[0,5],[1,9],[2,11],[3,13],[3.85,15],[3.95,21],[4.3,20],[4.34,13]],jamon:[[0,13],[.5,25],[1,30],[1.6,25],[2.1,10],[3,6],[4,6],[5,7]],globo:[[0,13],[.5,25],[1,29],[1.45,20],[1.62,8]],holgada:[[0,6],[.6,13],[1,17],[2,20],[3,21],[3.6,23],[4.2,27],[4.62,25],[4.82,11]],ajustada:[[0,3],[1,3.5],[2,3.5],[3,3.5],[4,3.5],[5,3.5]]};
 // shirt, jacket or dress bodice, with sleeves grown from the armholes
 L.top=(name,o)=>{const g=new Shape(name,{layer:o.layer||2,mat:o.mat||'tela'}),e=o.e??6,open=o.open,H=o.hem??Y[5]+20,rows=[],ws=[];
  const nk=B.rows.neck,z0=zc(nk);rows.push(nk.map(p=>{const q=ease(p,o.neckE??e*.5,z0);q[1]+=2;return q}));ws.push({Neck:.35,Chest:.65});
  let li=0;for(let i=0;i<7;i++)if(i<3||Y[i]<H-14){rows.push(T[i].map((p,c)=>{const q=ease(p,i>=4&&o.tuck?Math.min(e,1.5):e,zc(T[i]));if(i==0)q[1]-=e*.7;if(o.box&&i>2){/* hangs straight from the chest instead of following the waist */const a=ease(T[2][c],e,zc(T[2])),b=ease(T[5][c],e,zc(T[5])),z=(a[2]+b[2])/2;q[0]=lerp(q[0],Math.sign(q[0])*Math.max(Math.abs(q[0]),Math.abs(lerp(a[0],b[0],(i-2)/3))*1.03),i==3?o.box*.15:o.box);if(Math.abs(z)>Math.abs(q[2]))q[2]=lerp(q[2],z,o.box*.8)}return q}));ws.push(WT[i]);li=i;if(i==2&&Y[3]<H-14)for(const t of ROUND_T){const r=chestAt(T[2],T[3],t,+B.fem);rows.push(r.map(p=>ease(p,e,zc(r))));ws.push(L.wt(lerp(Y[2],Y[3],t)))}}
  const he=o.tuck?Math.min(e,1.5):e+(o.flare||0);rows.push(L.sect(H,he).map((p,c)=>[p[0],H+(o.point&&c%6==0?o.point:0)+(o.drop?o.drop(c):0),p[2]]));ws.push(L.hang(.7)([0,H,0]).Hips!=null&&H>Y[5]?L.hang(.7):L.wt(H));
  // an open front keeps its own edge column: the cloth beside it still follows the chest instead of cutting across it
  const edge=[[],[]];if(open)rows.forEach((r,i)=>{const t=i/(rows.length-1),w=typeof open=='function'?open(r[0][1],i):open;[1,-1].forEach((m,j)=>{const c=m>0?1:11,k=m>0?2:10,x1=Math.abs(r[c][0]),x2=Math.abs(r[k][0]),at=x=>x<=x1?lerpP(r[0],r[c],x/Math.max(1,x1)):lerpP(r[c],r[k],Math.min(.94,(x-x1)/Math.max(1,x2-x1))),E=at(Math.max(1.5,w)),C=w>x1-9?at(w+9):r[c];if(i>rows.length-3){E[2]+=7;if(w>x1-9)C[2]+=7}edge[j].push(E);r[c]=C})});
  const hole=(r,i)=>(r==1||r==2)&&[2,3,8,9].includes(i);
  const ids=rows.map((r,i)=>r.map((p,c)=>(i==2&&(c==3||c==9))||(open&&c==0)?-1:g.add(p,typeof ws[i]=='function'?ws[i](p):ws[i])));
  g.loft(ids,o.chart,{tag:B.fem&&Y[3]<H-14?{curve:3}:{},skip:(r,i)=>hole(r,i)||(open&&(i==0||i==11))});
  if(open)edge.forEach((E,j)=>{const e=E.map((p,i)=>g.add(p,typeof ws[i]=='function'?ws[i](p):ws[i])),c=j?11:1;for(let r=0;r<e.length-1;r++)g.face(j?[ids[r][c],ids[r+1][c],e[r+1],e[r]]:[e[r],e[r+1],ids[r+1][c],ids[r][c]],o.chart,{r,i:j?11:0})});
  const S=o.sleeveSpec||L.SLEEVE[o.sleeve||'ninguna'];
  if(S)for(const s of'LR'){const m=s=='L'?1:-1,c=k=>m>0?k:12-k,h=[ids[2][c(2)],ids[1][c(2)],ids[1][c(3)],ids[1][c(4)],ids[2][c(4)],ids[3][c(4)],ids[3][c(3)],ids[3][c(2)]];const max=o.sleeveMax??9;
   const rr=S.filter(q=>q[0]<=max).map(([t,x])=>{const r=arm(s,t,x+e-5);if(o.sag&&t>3.5)for(const p of r)if(t<4.8)p[1]+=o.sag*(t-3.5);return g.ring(r,armW(s,t))});g.loft([h,...rr],o.sleeveChart||o.chart,{flip:m<0,tag:{sleeve:1}})}
  if(o.lining){g.line(o.thick||2.5,o.lining);
   // the lining only exists where an opening can show it; inside sleeves and under the arms it would cut through the cloth
   const last=S?S.filter(q=>q[0]<=(o.sleeveMax??9)).length-1:0;g.F=g.F.filter(F=>!F.tag?.inside||(F.tag.sleeve?F.tag.r>=last:F.tag.i<=1||F.tag.i>=10||F.tag.r>=rows.length-2))}else g.hem(o.thick||4);return g};
 // bodice without shoulders: its top edge dips under the arms and rises over the chest, shoulders stay bare
 L.tube=(name,o)=>{const g=new Shape(name,{layer:o.layer||2,mat:'tela'}),e=o.e??6,H=o.hem,top=[lerp(Y[1],Y[2],.42),lerp(Y[1],Y[2],.22),Y[2]-6,Y[2]+8,Y[2]-8,lerp(Y[1],Y[2],.62),lerp(Y[1],Y[2],.62)],yt=c=>top[c>6?12-c:c];
  const at=(y,c,ee)=>L.sect(y,ee)[c],line=f=>g.ring(Array.from({length:12},(_,c)=>f(c)),p=>L.wt(p[1]));
  const rows=[line(c=>at(yt(c),c,e*.7)),line(c=>at(lerp(yt(c),lerp(Y[2],Y[3],.34),.55),c,e))];
  for(const y of[...ROUND_T.map(t=>lerp(Y[2],Y[3],t)),...Y.slice(3)].filter(y=>y<H-14&&y>Y[2]+9))rows.push(g.ring(L.sect(y,y>=Y[4]&&o.tuck?Math.min(e,1.5):e),L.wt(y)));
  rows.push(g.ring(L.sect(H,o.tuck?1.5:e+(o.flare||0)),H>Y[5]?L.hang(.7):L.wt(H)));g.loft(rows,o.chart,{tag:B.fem?{curve:2}:{}});return g.hem(4)};
 // closed band around an arm / leg / torso
 const band=(g,a,b,chart,o={})=>{g.loft([a,b].map((r,i)=>g.ring(r,o.w[i]||o.w)),chart,{flip:o.flip,strip:o.strip})};
 L.cuffs=(g,t0,t1,e0,e1,chart)=>{for(const s of'LR')g.loft([[t0,e0],[t1,e1]].map(([t,e])=>g.ring(arm(s,t,e),armW(s,t))),chart,{flip:s=='R',tag:{cuff:1}});return g};
 L.armTube=(name,spec,chart,o={})=>{const g=new Shape(name,{layer:o.layer||3,mat:o.mat||'tela'});for(const s of o.only||'LR')g.loft(spec.map(([t,e])=>g.ring(arm(s,t,e),armW(s,t))),chart,{flip:s=='R'});return g.hem(4)};
 L.legTube=(name,spec,chart,o={})=>{const g=new Shape(name,{layer:o.layer||1,mat:o.mat||'tela'});for(const s of o.only||'LR')g.loft(spec.map(([t,e])=>g.ring(leg(s,t,e),legW(s,t))),chart,{flip:s=='R'});return g.hem(o.thick||3)};
 L.collar=(g,y0,y1,e0,e1,chart,o={})=>{const[w,f,b]=B.D.neck,r=y=>B.rows.n0.map((p,i)=>lerpP(p,B.rows.neck[i],clamp((y-278)/38)).map((v,k)=>k==1?y+(o.dip||0)*Math.max(0,p[2])/30:v));band(g,r(y0).map(p=>ease(p,e0,0)),r(y1).map(p=>ease(p,e1,0)),chart,{w:[{Neck:.7,Head:.1,Chest:.2},{Neck:.4,Chest:.6}]});return g};
 L.pants=(name,o)=>{const g=new Shape(name,{layer:o.layer||1,mat:'tela'}),e=o.e??5,y0=o.waist??Y[4]+30,rows=[y0,...[Y[4],Y[5]].filter(y=>y>y0+12)].map(y=>g.ring(L.sect(y,e+(o.we||0)),L.wt(y)));
  const h=g.ring(T[6].map(p=>ease(p,e,zc(T[6]))),'Hips');rows.push(h);g.loft(rows,o.chart);const M=g.add([0,B.D.leg[0][1]<840?768:772,2],'Hips');
  for(const s of'LR'){const m=s=='L'?1:-1,c=k=>m>0?k:(12-k)%12,l0=[1,2,3,4,5,6].map(k=>h[c(k)]);l0.push(M,h[0]);g.loft([l0,...o.legs.map(([t,x])=>g.ring(leg(s,t,x),legW(s,t)))],o.chart,{flip:m<0})}return g.hem(4)};
 // how far from the axis cloth must stay to clear both legs between two heights, along angle a
 L.clear=(ya,yb,e)=>{const pts=[];for(const s of['L','R']){const A=B.rows.leg[s],y=r=>r.reduce((t,p)=>t+p[1]/r.length,0);for(let i=0;i<7;i++){const a=y(A[i]),b=y(A[i+1]);for(const h of[ya,(ya+yb)/2,yb])if(h>=a&&h<=b)A[i].forEach((p,k)=>pts.push(lerpP(p,A[i+1][k],(h-a)/(b-a||1))));if(a>ya&&a<yb)pts.push(...A[i])}}
  // from the hip row down to the first leg ring the body is the span between both
  {const H=B.rows.torso[6],y0=Y[6],y1=B.D.leg[0][1];for(const s of['L','R']){const c=k=>s=='L'?k:(12-k)%12,l0=[1,2,3,4,5,6].map(k=>H[c(k)]);l0.push([0,y0+20,2],H[0]);for(const q of[0,.25,.5,.75,1]){const h=ya+(yb-ya)*q;if(h>=y0&&h<=y1)B.rows.leg[s][0].forEach((p,k)=>{const v=lerpP(l0[k],p,(h-y0)/(y1-y0)),r=Math.hypot(v[0],v[2])||1,u=Math.max(0,1-15/r);pts.push([v[0]*u,v[1],v[2]*u])})}}}
  const N=Array.from({length:32},(_,i)=>{const t=i/16*Math.PI,n=[Math.sin(t),Math.cos(t)];return[...n,Math.max(0,...pts.map(p=>p[0]*n[0]+p[2]*n[1]))+e]});
  return pts.length?(x,z)=>{const r=Math.hypot(x,z)||1;return Math.min(...N.map(([nx,nz,h])=>{const c=(nx*x+nz*z)/r;return c>.05?h/c:1e9}))}:()=>0};
 // skirt: waistband then pleated panels opening to a polygonal hem
 L.skirt=(name,o)=>{const g=new Shape(name,{layer:o.layer||2,mat:'tela'}),P=o.pleats??10,N=P*2,e=o.e??7,y0=o.waist??Y[4],y1=o.hem,bh=o.band??30,n=o.rows??4,ws=o.w||L.hang(.8);const w=o.hw*(o.fit===false?1:lerp(1,L.hx,.6)),f=o.hf,b=o.hb;
  const gap=(y1-y0-bh)/n;const ring=(y,t,pl)=>{const lim=t?L.clear(y-gap*(o.slant?.5:1)-(o.slant?120*t:0),y+gap*.9,o.slant?24:20):null;const base=L.sect(Math.min(y,Y[6]),e),up=L.sect(y0+bh,e);return Array.from({length:N},(_,i)=>{const a=((i>>1)+(i%2?.86:0)-.43)/P*2*Math.PI,q=L.at(base,a),u=L.at(up,a),hx=Math.sin(a)*w,hz=Math.cos(a)>0?Math.cos(a)*f:Math.cos(a)*b,k=Math.pow(t,o.curve??.9);let x=lerp(u[0],hx,k),z=lerp(u[2],hz,k);const rq=Math.hypot(q[0],q[2]),rx=Math.hypot(x,z);if(rx<rq+1){x*=(rq+1)/rx;z*=(rq+1)/rx}const d=pl*(i%2?0:-1),r=Math.hypot(x,z)||1;if(lim){const m=lim(x,z);if(r+d<m){x*=(m-d)/r;z*=(m-d)/r}}return[x+x/r*d,y+(t==1?(i%2?0:-(o.step??8))+(o.drop?o.drop(a):0):0)+(o.slant?o.slant(a)*t:0),z+z/r*d]})};
  const rows=[];if(bh)rows.push(g.ring(ring(y0,0,0),L.wt(y0)));rows.push(g.ring(ring(y0+bh,0,0),L.wt(y0+bh)));const v=bh?[0,.06]:[0];for(let i=1;i<=n;i++){const t=i/n;rows.push(g.ring(ring(lerp(y0+bh,y1,t),t,(o.depth??16)*Math.pow(t,.6)),p=>ws(p)));v.push(lerp(v[0]+(bh?.06:0),1,t))}
  g.loft(rows,null,{strip:o.chart,v,u:Array.from({length:N+1},(_,i)=>((i>>1)+(i%2?.86:0))/P)});return o.lining?g.line(5,o.lining):g.hem(5)};
 // open sheet given by rows of half-columns [front edge .. centre back], mirrored
 L.drape=(name,rows,o)=>{const g=new Shape(name,{layer:o.layer||5,mat:'tela'});const id=rows.map(r=>{const q=[...r,...r.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z])];if(o.asym)q.forEach((p,i)=>o.asym(p,i));return g.ring(q,o.w)});g.loft(id,o.chart,{open:true});return o.lining?g.line(5,o.lining):g.hem(5)};
 L.belt=(name,o)=>{const g=new Shape(name,{layer:o.layer||4,mat:'tela'});for(const[y,h,e,tilt=0,strip]of o.bands){const r=k=>L.sect(clamp(y+k*h,Y[1],Y[6]),e).map(p=>[p[0],y+k*h+p[0]*tilt,p[2]]);const a=r(0),b=r(1);g.loft([g.ring(a,L.wt(y)),g.ring(b,L.wt(y+h))],null,{strip:strip||o.chart})}return g.hem(5)};
 // shoes: shaft, foot, platform and heel, each a clean ring
 L.shoes=(name,o)=>{const g=new Shape(name,{layer:3,mat:'tela'});g.sides=true;const h=o.heel||0,p=o.platform||8,e=o.e??5;const slim=o.slim??.93,pitch=q=>[q[0],q[1]+h*smooth(-25,45,q[2]),q[2]];
  for(const s of'LR'){const m=s=='L'?1:-1,fl=m<0,W=q=>q[2]>55?{['Toes'+s]:.8,['Foot'+s]:.2}:{['Foot'+s]:1};
   const up=(o.shaft||[[5.2,e]]).map(([t,x])=>g.ring(leg(s,t,x).map(q=>t>5?pitch(q):q),legW(s,t))),low=[[6,e],[7,e],[8,e+2]].map(([t,x])=>g.ring(leg(s,Math.min(t,7.999),x).map(q=>{const f=B.D.leg[7],c=(f[0]+f[2])/2*Math.sign(q[0]);q=[c+(q[0]-c)*slim,q[1],q[2]];return t==8?pitch([q[0],1395,q[2]]):pitch(q)}),W));g.loft([...up,...low],o.chart,{flip:fl});
   const top=low[2].map(i=>g.px[i]),sole=g.ring(top.map(q=>[q[0],h?q[1]+p*smooth(-30,30,q[2]):1395+p,q[2]]),W);g.loft([low[2],sole],'suela',{flip:fl});g.cap(sole,'suela',!fl);
   if(h){const c=top.reduce((a,q)=>[a[0]+q[0]/8,0,0],[0,0,0])[0],z=Math.min(...top.map(q=>q[2])),y=1391,b=1395+h+p,R=(yy,k,zz)=>[[1,0],[1,-1],[-1,-1],[-1,0]].map(([a,d])=>[c+a*28*k,yy,z+3+zz+(d?0:52*k)]);g.solid(()=>{const a=g.ring(R(y,1,0),'Foot'+s),d=g.ring(R(b,.78,4),'Foot'+s);g.loft([a,d],'suela');g.cap(a,'suela');g.cap(d,'suela',true)})}}
  g.hem(4);return g};
 return L}
