// glasses.js — frames for every face: one closed loop of quads per lens, a bridge and two arms that go round the head.
// Each shape lists eight corners around the eye [towards the ear, down] for a lens of size 1.
const circle=(w,h)=>Array.from({length:8},(_,i)=>{const a=(i+.5)*Math.PI/4;return[Math.sin(a)*w*1.04,-Math.cos(a)*h*1.04]});
const box=(w,h,c=.72)=>[[w*c,-h],[w,-h*c],[w,h*c],[w*c,h],[-w*c,h],[-w,h*c],[-w,-h*c],[-w*c,-h]];
export const LENS={
 ovalados:{n:'ovalados',p:circle(30,22)},redondos:{n:'redondos',p:circle(27,27)},rectangulares:{n:'rectangulares',p:box(30,17,.84)},
 finos:{n:'finos y bajos',p:box(28,12,.80),y:9},gato:{n:'ojo de gato',p:[[17,-19],[34,-26],[30,4],[16,20],[-13,20],[-26,8],[-27,-9],[-14,-17]]},
 media_luna:{n:'media luna',p:[[15,-9],[30,-9],[28,6],[14,18],[-14,18],[-28,6],[-30,-9],[-15,-9]],y:8},
 aviador:{n:'aviador',p:[[18,-20],[32,-16],[30,6],[17,25],[-3,27],[-20,11],[-28,-10],[-17,-20]]},cuadrados:{n:'cuadrados grandes',p:box(31,25,.88)}};
export const LENSES=Object.keys(LENS);
const lerp_=(a,b,t)=>a+(b-a)*t;
// the skin of a carved head: how far forward it is at x, y, and how far to the side at y, z (undefined where there is none)
export const skinOf=B=>{const T=[];for(const F of B.part.F)if(F.tag?.z=='cabeza'||F.tag?.nose){const q=F.f.map(i=>B.part.px[i]);T.push([q[0],q[1],q[2]],[q[0],q[2],q[3]])}
 const hit=(i,j,k)=>(u,v)=>{let m;for(const[a,b,c]of T){const d=(b[j]-c[j])*(a[i]-c[i])+(c[i]-b[i])*(a[j]-c[j]);if(Math.abs(d)<1e-6)continue;const s=((b[j]-c[j])*(u-c[i])+(c[i]-b[i])*(v-c[j]))/d,t=((c[j]-a[j])*(u-c[i])+(a[i]-c[i])*(v-c[j]))/d;if(s<-.001||t<-.001||s+t>1.001)continue;const h=s*a[k]+t*b[k]+(1-s-t)*c[k];if(m===undefined||h>m)m=h}return m};return{front:hit(0,1,2),side:hit(2,1,0)}};
// masks, patches and visors are drawn for the first face, with its eyes at 45, 200. On a carved head they go to where its eyes are, lie over its real nose at the same
// distance from the skin, and their straps stay outside the temples
export function fitMask(B,face,parts,mid){if(!B.own)return;const K=B.spec.head,fw=B.fw,sk=skinOf(B),ex=mid??45+(face.eyeSpace||0)*8,up=B.own.eye+(face.eyeY||0)*8,sm=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
 const top=(x,y,r)=>{let m=-1e9;for(const i of[-r,0,r])for(const j of[-r,0,r]){const v=sk.front(x+i,y+j);if(v!==undefined&&v>m)m=v}return m};
 for(const p of parts){const M=p.name.match(/^(parche_medico|parche|antifaz|mascara_\w+|cubrebocas|respirador|visor_luz)( correa)?$/);if(!M)continue;const low=/^(mascara_gas|mascara_ninja|cubrebocas|respirador)$/.test(M[1]);
  p.px.forEach((q,i)=>{const x=q[0]/K/fw,y=291-(291-q[1])/K,a=Math.abs(x),o=[...q];
   const whole=/^(parche|antifaz|visor)/.test(M[1]);/* a full mask stretches between brow and mouth; a small piece moves whole */
   if(!low){o[1]-=up*K*(whole?1:(1-sm(214,246,y))*sm(96,150,y));if(!M[2]){if(M[1].startsWith('parche'))o[0]+=Math.sign(o[0])*(ex-45)*K*fw;else o[0]*=1+(ex/45-1)*(1-sm(74,96,a))*(whole?1:sm(130,165,y)*(1-sm(222,250,y)))}}
   if(M[2]){if(a>30&&q[2]>-60){const v=sk.side(o[2],o[1]);if(v!==undefined)o[0]=Math.sign(o[0])*Math.max(Math.abs(o[0]),v+5.5)}else if(q[2]>0){const v=top(o[0],o[1],3);if(v>-1e8)o[2]=Math.max(o[2],v+2)}}
   else{const was=top(q[0],q[1],4),now=top(o[0],o[1],4),d=was>-1e8&&now>-1e8?Math.max(-12,Math.min(12,now-was)):0,v=Math.abs(o[0])<26?top(o[0],o[1],9):sk.front(o[0],o[1])??-1e9;o[2]+=d;if(v>-1e8)o[2]=Math.max(o[2],v+(M[1].startsWith('parche')?5.5:2.5))}
   p.px[i]=o;p.P[i]=[o[0]/1354,(1397-o[1])/1354,o[2]/1354]})}}
export function glasses(g,B,face,a,chart,mid){const G=LENS[a.shape]||LENS.ovalados,k=a.size??1.05,cx=mid??45+(face.eyeSpace||0)*8,cy=200-(face.eyeY||0)*8-(B.own?B.own.eye:0)+(G.y||0)*k,W=.95,up=B.own?.my==4?6:0,/* the full cheeks of the child */
 sk=mid!=null&&skinOf(B),
 // the frame follows the turn of the face
 z=x=>sk?fit-Math.abs(x)*slope:B.own?104+5*B.own.sq+up-Math.abs(x)*.6:122-Math.max(0,Math.abs(x)-15)*.68,at=(x,y,d=0)=>B.hp([x*B.fw,y,z(x)+Math.max(0,y-206)*(B.own?0:.16)+d]),lim=x=>Math.min(sk?B.own.half*.93:86,Math.max(sk?10:7,x));let fit=0,slope=.60;
 // on a stout face it rests: the bridge on its broad nose, and the rims a hair in front of brow and cheek, wherever they stand out most
 const HK=B.spec.head,skZ=(x,y)=>{const p=B.hp([x*B.fw,y,0]),v=sk.front(p[0],p[1]);return v===undefined?-1e3:(v-p[2])/HK};
 if(sk){for(const[x,y]of G.p)for(const t of[.6,1])if(cx+x*k*t>13)fit=Math.max(fit,skZ(lim(cx+x*k*t),cy+y*k*t)+lim(cx+x*k*t)*slope+2.6)}
 for(const m of[1,-1]){const P=G.p.map(([x,y])=>[lim(cx+x*k),cy+y*k]);
  g.solid(()=>{const R=P.map(([x,y])=>{const d=[x-cx,y-cy],l=Math.hypot(...d)||1,u=[d[0]/l*W,d[1]/l*W];return g.ring([[1,.9],[1,-.9],[-1,-.9],[-1,.9]].map(([s,t])=>at(m*(x+u[0]*s),y+u[1]*s,t)),'Head')});g.loft([...R,R[0]],chart)});
  if(a.lens=='oscuro')g.solid(()=>{const r=t=>g.ring(P.map(([x,y])=>at(m*x,y,t)),'Head'),f=r(.4),b=r(-.4);g.loft([b,f],chart+'2');g.cap(f,chart+'2',true);g.cap(b,chart+'2')});
  const o=P.reduce((q,p)=>p[0]-p[1]*.3>q[0]-q[1]*.3?p:q),y=Math.min(cy,o[1]+3);const yt=y-(y-190)*.3,Z0=at(m*o[0],y),ear={p:B.hp([m*(B.earX+7),190,-20]),w:1.2,t:1.1},side=sk?[.2,.45,.7,1].map(t=>{const p=[Z0[0],lerp_(Z0[1],B.hp([0,yt,0])[1],t),lerp_(Z0[2],B.hp([0,0,30])[2],t)],v=sk.side(p[2],p[1]);p[0]=m*Math.max((v??0)+3.2,t<.3?Math.abs(Z0[0]):0);return{p,w:1.2,t:1.1}}):[{p:B.hp([m*88*B.fw,yt,62]),w:1.2,t:1.1}];g.blade([{p:Z0,w:1.2,t:1.1},...side,ear],'Head',chart,{side:[0,1,0]})}
 const i=G.p.reduce((q,p)=>Math.abs(p[1]+5)-p[0]*-.3<Math.abs(q[1]+5)-q[0]*-.3?p:q),x=lim(cx+i[0]*k),y=cy+i[1]*k;g.blade([{p:at(-x,y),w:1.1,t:1.1},{p:B.hp([0,y-3,sk?Math.max(skZ(0,y-3)+2.2,fit-10):B.own?107+6*B.own.sq+up:125]),w:1.1,t:1.1},{p:at(x,y),w:1.1,t:1.1}],'Head',chart,{side:[0,1,0]});
 g.inkW=g.P.map(()=>.4)}
