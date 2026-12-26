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
export function glasses(g,B,face,a,chart){const G=LENS[a.shape]||LENS.ovalados,k=a.size??1.05,cx=45+(face.eyeSpace||0)*8,cy=200-(face.eyeY||0)*8+(G.y||0)*k,W=.95,
 // the frame follows the turn of the face
 z=x=>122-Math.max(0,Math.abs(x)-15)*.68,at=(x,y,d=0)=>B.hp([x*B.fw,y,z(x)+Math.max(0,y-206)*.16+d]),lim=x=>Math.min(86,Math.max(7,x));
 for(const m of[1,-1]){const P=G.p.map(([x,y])=>[lim(cx+x*k),cy+y*k]);
  g.solid(()=>{const R=P.map(([x,y])=>{const d=[x-cx,y-cy],l=Math.hypot(...d)||1,u=[d[0]/l*W,d[1]/l*W];return g.ring([[1,.9],[1,-.9],[-1,-.9],[-1,.9]].map(([s,t])=>at(m*(x+u[0]*s),y+u[1]*s,t)),'Head')});g.loft([...R,R[0]],chart)});
  if(a.lens=='oscuro')g.solid(()=>{const r=t=>g.ring(P.map(([x,y])=>at(m*x,y,t)),'Head'),f=r(.4),b=r(-.4);g.loft([b,f],chart+'2');g.cap(f,chart+'2',true);g.cap(b,chart+'2')});
  const o=P.reduce((q,p)=>p[0]-p[1]*.3>q[0]-q[1]*.3?p:q),y=Math.min(cy,o[1]+3);g.blade([{p:at(m*o[0],y),w:1.2,t:1.1},{p:B.hp([m*88*B.fw,y-(y-190)*.3,62]),w:1.2,t:1.1},{p:B.hp([m*(B.earX+7),190,-20]),w:1.2,t:1.1}],'Head',chart,{side:[0,1,0]})}
 const i=G.p.reduce((q,p)=>Math.abs(p[1]+5)-p[0]*-.3<Math.abs(q[1]+5)-q[0]*-.3?p:q),x=lim(cx+i[0]*k),y=cy+i[1]*k;g.blade([{p:at(-x,y),w:1.1,t:1.1},{p:B.hp([0,y-3,125]),w:1.1,t:1.1},{p:at(x,y),w:1.1,t:1.1}],'Head',chart,{side:[0,1,0]});
 g.inkW=g.P.map(()=>.4)}
