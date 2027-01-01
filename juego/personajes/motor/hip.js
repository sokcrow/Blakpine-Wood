// hip.js — how a body and everything it wears bends at the hip and at the knee. One rule for every build, race and garment.
// Two pairs of helper bones: each turns half of what its joint turns, so no point is ever torn between two bones that lie 90° apart, and
// from 45° on it moves back a little: that keeps the seat (and the front of the knee) round and draws the fold in front inwards.
import {H,FLOOR} from './kit.js';
import {clamp,lerp,smooth} from './mesh.js';
export const HELP=['HipL','HipR','KneeL','KneeR','LapL','LapR','SideL','SideR','DrapeL','DrapeR'],HELPUP={HipL:'Hips',HipR:'Hips',KneeL:'ThighL',KneeR:'ThighR',LapL:'Hips',LapR:'Hips',SideL:'Hips',SideR:'Hips',DrapeL:'ThighL',DrapeR:'ThighR'};
const {sin,cos,max,min,abs,hypot,atan2}=Math;
// what is cut to the body and has to bend with it; charms, bags and weapons keep the one bone they hang from
const WORN=/^(Cuerpo|Torso|Pantalón|Chaleco|Vestido|Falda|Enagua|Calcetas|Peto|Tabardo|Cintur|Cinto|Fajín|Cors|Faja|Bomber|Frac|Saco|Abrigo|Gabardina|Chaqueta|Sobrefalda|Faldar|Faldón|Quijotes|Delantal|Pareo|Poncho|Forro|Capelina)/;
// how much a point goes with the thigh, 0..1. In front the bend is centred on the joint, as high above it as below, and all that lies between
// both ends goes with the helper: it is what folds inwards. Behind, the turn is spread over a longer way and the helper takes only part of
// it, so the seat rolls round. Towards the middle it runs down along the groin: both legs part from a bridge that belongs to the pelvis alone
const BACK=[[-80,0],[-20,.22],[20,.52],[60,.80],[100,1]];
const CAP=[[-60,0],[-20,.3],[0,.45],[30,.7],[75,1]];
const track=(T,x)=>{if(x<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(x<=T[i][0])return lerp(T[i-1][1],T[i][1],(x-T[i-1][0])/(T[i][0]-T[i-1][0]));return T.at(-1)[1]};
// r = how far the front stands from the joint, a = the turn it is made for (about 150°, a deep squat): with these shares every point between
// both ends lands on the one line where thigh and belly meet, so neither passes through the other
const fold=(v,r,a)=>{const d=abs(v),h=min(1,max(0,d/(d+r*sin(a/2)-d*cos(a/2)||1)));return .5+Math.sign(v)*(d>=r*Math.tan(a/2)?1:h)/2};const FA=2.6;
export const thighShare=(x,u,z,g,r=70)=>{x=abs(x);const v=u-lerp(2*g,0,smooth(6,70,x)),f=smooth(-25,25,z);return[lerp(track(BACK,v),fold(v,clamp(z,58,r),FA),f)*max(clamp(x/6),smooth(g,g+25,u)),lerp(.45,1,f)]};
// t -> pelvis, helper, thigh. k = how much of the middle the helper takes; the rest is shared by the two bones themselves
const share=(t,k,s,b,a,c,o)=>{const p=(n,v)=>{if(v>.004)o[n]=(o[n]||0)+v},m=(1-abs(2*t-1))*k;p(a,s*(1-t-m/2));p(b,s*m);p(c,s*(t-m/2));return o};
const ARM=w=>{for(const k in w)if(/Arm|Forearm|Hand|Finger|Thumb/.test(k)&&w[k]>.02)return true;return false};
const LOOSE=w=>{let l=0;for(const k in w)if(/^Skirt/.test(k))l+=w[k];return l};
// one more ring where the thigh has a long bare stretch right under the groin: halfway along the edges that are already there, so the
// outline stays as it is. The cut follows the band of quads all the way round, and is left undone where it cannot close
function ring(p,yj){const key=(a,b)=>a<b?a+','+b:b+','+a,E=new Map(),y=i=>FLOOR-p.P[i][1]*H-yj,cut=new Map();
 p.F.forEach(F=>F.f.forEach((a,k)=>{const b=F.f[(k+1)%4];if(a==b)return;const e=key(a,b);E.has(e)?E.get(e).push([F,k]):E.set(e,[[F,k]])}));
 const tall=(a,b)=>{const u=y(a),v=y(b),m=(u+v)/2;return m>50&&m<150&&abs(u-v)>62&&abs(p.P[a][0]*H)>1&&abs(p.P[b][0]*H)>1};
 for(const e0 of E.keys()){const[a0,b0]=e0.split(',').map(Number);if(cut.has(e0)||!tall(a0,b0))continue;const S=new Set([e0]),Q=[e0];let ok=1;
  while(Q.length&&ok)for(const[F,k]of E.get(Q.pop())){const c=F.f[(k+2)%4],d=F.f[(k+3)%4],e=key(c,d);if(new Set(F.f).size<4||!tall(c,d)){ok=0;break}if(!S.has(e)){S.add(e);Q.push(e)}}
  if(ok)for(const e of S)cut.set(e,-1)}
 if(!cut.size)return;for(const e of cut.keys()){const[a,b]=e.split(',').map(Number),w={};for(const i of[a,b])for(const k in p.W[i])w[k]=(w[k]||0)+p.W[i][k]/2;cut.set(e,p.P.length);p.P.push(p.P[a].map((v,k)=>(v+p.P[b][k])/2));if(p.px?.[b])p.px[p.P.length-1]=p.px[a].map((v,k)=>(v+p.px[b][k])/2);p.W.push(w);if(p.inkW?.length)p.inkW[p.P.length-1]=((p.inkW[a]??1)+(p.inkW[b]??1))/2}
 const mid=(a,b)=>a.map((v,k)=>(v+b[k])/2);p.F=p.F.flatMap(F=>{const f=F.f,k=[0,1].find(k=>cut.has(key(f[k],f[k+1]))&&cut.has(key(f[k+2],f[(k+3)%4])));if(k==null)return[F];const r=[0,1,2,3].map(j=>(j+k)%4),[a,b,c,d]=r.map(j=>f[j]),[A,B,C,D]=r.map(j=>F.uv[j]),m=cut.get(key(a,b)),n=cut.get(key(c,d)),M=mid(A,B),N=mid(C,D);return[{...F,f:[a,m,n,d],uv:[A,M,N,D]},{...F,f:[m,b,c,n],uv:[M,B,C,N]}]})}
export function hipWeights(parts,B){const J=B.joints,yj=J.ThighL[1],g=clamp(B.D.crotch-yj-13,20,70),r=clamp(reach(parts,yj),60,120);
 for(const p of parts)if(/^(Cuerpo|Pantalón|Medias|Calcetas)$/.test(p.name))ring(p,yj);
 const SWING=new Set(parts.filter(p=>p.name!='Torso'&&p.W.some(w=>LOOSE(w)>.3)));
 for(const p of parts){if(!WORN.test(p.name))continue;p.P.forEach((q,i)=>{const w=p.W[i],th=(w.ThighL||0)+(w.ThighR||0),s=(w.Hips||0)+th;if(s<.02||p.name!='Torso'&&LOOSE(w)>.3||SWING.has(p)&&LOOSE(w)>.02)return;const x=q[0]*H,y=FLOOR-q[1]*H,u=y-yj;if(u<-150&&!th)return;
   const S=x>0?'L':'R',[t0,k]=thighShare(x,u,q[2]*H,g,r),/* the back hem of a shirt hangs level from the waist */t=TOPS.test(p.name)?t0*smooth(-30,30,q[2]*H):t0,o={};let l=0;for(const b in w)if(/^Skirt/.test(b))l+=w[b];else if(!/^(Hips|Thigh)/.test(b))o[b]=w[b];share(t,k,s+l,'Hip'+S,'Hips','Thigh'+S,o);p.W[i]=o})}
 knees(parts,J);lap(parts,B);drape(parts,B,[...SWING]);
 /* the slivers left out above go back to the rest */for(const p of parts)for(const w of p.W){let t=0;for(const b in w)t+=w[b];if(abs(t-1)>1e-4&&t>.5)for(const b in w)w[b]/=t}}
// a skirt stands away from the leg. Sitting down that air would hold it up over the thighs, so what goes with the thigh hangs from a hinge
// at the groin and comes down by the angle between cloth and leg. Standing and walking the hinge stays shut
function drape(parts,B,list){B.drape=null;if(B.spec.youth=='infante')return;const J=B.joints,yj=J.ThighL[1],front=(ps,u0)=>{let z=0;for(const p of ps)for(const q of p.P){const u=FLOOR-q[1]*H-yj;if(abs(u-u0)<34&&abs(q[0]*H-J.ThighL[0])<60)z=max(z,q[2]*H)}return z};
 list=list.filter(p=>/^(Falda|Vestido|Enagua|Volante|Sobrefalda|Pareo)/.test(p.name));if(!list.length)return;const body=parts.filter(p=>/^(Cuerpo|Pantalón|Medias|Calcetas)$/.test(p.name)),z0=front(list,10),low=[90,130,170,210,250].map(u=>front(list,u)&&atan2(front(list,u)-z0,u-10)-atan2(front(body,u)+27-z0,u-10)).filter(Boolean);
 if(!z0||!low.length)return;B.drape={long:min(...list.flatMap(p=>p.P.map(q=>FLOOR-q[1]*H-J.ShinL[1])).map(u=>-u))<-25,z:z0,d:/* the ring that touches first decides */clamp(min(...low),0,.7)};for(const p of list)p.W=p.W.map(w=>{const o={};for(const b in w)o[b.replace(/^Thigh/,'Drape')]=w[b];return o})}
// the knee, the same way round: the fold is behind and the round side in front
const KN=.010,LEGS=/^(Calzado|Grebas|Rodilleras|Botas|Polainas|Correas)/;
function knees(parts,J){const yk=J.ShinL[1],zk=J.ShinL[2];for(const p of parts){if(!WORN.test(p.name)&&!LEGS.test(p.name))continue;p.P.forEach((q,i)=>{const w=p.W[i],S=q[0]>0?'L':'R',T='Thigh'+S,N='Shin'+S,s=(w[T]||0)+(w[N]||0),u=FLOOR-q[1]*H-yk,z=q[2]*H-zk;if(s<.3||abs(u)>150||LOOSE(w)>.02)return;
  const f=smooth(18,-18,z),t=lerp(track(CAP,u),fold(u,clamp(-z,40,80),2.45),f),o={};for(const b in w)if(b!=T&&b!=N)o[b]=w[b];share(t,lerp(.6,1,f),s,'Knee'+S,T,N,o);p.W[i]=o})}}
// the front edge of shirts and jackets hinges where the belly meets a level thigh, and lies down on it instead of going through
const TOPS=/^(Torso|Chaleco|Vestido|Peto|Bomber|Frac|Saco|Abrigo|Gabardina|Chaqueta|Tabardo)$/;
/* what swings has bones of its own */const top=p=>TOPS.test(p.name)&&(p.name=='Torso'||!p.W.some(w=>LOOSE(w)>.3));
const reach=(parts,yj)=>{let r=0;for(const p of parts)if(/^(Cuerpo|Pantalón|Quijotes)$/.test(p.name))for(const q of p.P){const u=FLOOR-q[1]*H-yj;if(abs(q[0]*H)>15&&u>55&&u<150)r=max(r,q[2]*H)}return r};
function lap(parts,B){const J=B.joints,yj=J.ThighL[1];let r=0,z=0,h=0,wide=0,cx=1e9;const at=(p,f)=>p.P.forEach((q,i)=>ARM(p.W[i])||f(abs(q[0]*H),FLOOR-q[1]*H-yj,q[2]*H,p.W[i],i));
 for(const p of parts)if(/^(Cuerpo|Pantalón|Quijotes)$/.test(p.name))at(p,(x,u,z)=>{if(x>15&&u>55&&u<150){r=max(r,z);wide=max(wide,x)}});
 for(const p of parts)if(top(p))at(p,(x,u,q,w)=>{if(abs(u+r)<60&&q>-30&&q<30&&x>50&&LOOSE(w)<.3)cx=min(cx,x);if(q<30||w.ThighL>.6||w.ThighR>.6)return;if(abs(u+r)<34)z=max(z,q);h=max(h,u+r)});
 /* a long coat holds the shirt in at the sides: there only the open front lifts */const coat=parts.some(p=>/^(Faldón|Abrigo|Gabardina)/.test(p.name)&&p.W.some(w=>LOOSE(w)>.3));
 B.lap={x:coat?0:clamp((wide-cx)*.6+4,0,20)/H,r:r/H,h:max(0,h)/H,z:(z||r)/H};if(h<4)return;
 for(const p of parts)if(top(p))at(p,(x,u,q,w,i)=>{if(ARM(w))return;const e=smooth(-26,20,u+r),k=e*smooth(8,44,q)*(coat?1-smooth(34,70,x):1),v=coat?0:smooth(-70,0,u+r)*(1-smooth(8,44,q))*smooth(-80,-20,q)*smooth(30,70,x);if(k+v<.01)return;const o={};for(const b in w)o[b]=w[b]*(1-k-v);const X=p.P[i][0]*H,t=smooth(-24,24,X);if(t>.02)o.LapL=k*t;if(t<.98)o.LapR=k*(1-t);if(v>.01)o[X>0?'SideL':'SideR']=v;p.W[i]=o})}
export function hipJoints(J,lap,drape){for(const s of'LR'){const T=J['Thigh'+s];J['Hip'+s]=[...T];J['Knee'+s]=[...J['Shin'+s]];J['Lap'+s]=lap?[T[0],T[1]-lap.r*H,lap.z*H]:[...T];J['Side'+s]=[...T];J['Drape'+s]=[T[0],T[1],drape?drape.z:T[2]]}}
// arc sine that from .7 on goes along its tangent instead of steeper and steeper
const near=x=>x<.7?Math.asin(x):min(1.5708,.7754+1.4003*(x-.7));
// after the legs are solved: Q local, G and X global. m = {qm,rot,ax,slerp,add}
export function helpers(Q,G,X,mv,J,c,m){const I=[0,0,0,1];
 const up=[];for(const s of'LR'){const T='Thigh'+s,q=Q[T]||I,half=m.slerp(I,q,.5),d=m.rot(q,[0,-1,0]),a=Math.atan2(d[2],-d[1]),d0=(c.lap?.r||.05)*.16*smooth(.7,1.9,a);
  Q['Hip'+s]=half;mv['Hip'+s]={p:m.rot(half,[0,0,-d0])};{const h=m.slerp(I,Q['Shin'+s]||I,.5),b=2*Math.acos(min(1,abs(h[3])))*2;Q['Knee'+s]=h;mv['Knee'+s]={p:m.rot(h,[0,0,KN*smooth(.7,2,b)])}}
  /* how far the edge has to lift to clear the thigh that comes up under it */let f=0,p=[0,0,0];if(c.lap?.h>.003&&a>.1){const n=m.rot(q,[0,0,1]),l=hypot(n[1],n[2])||1,ny=n[1]/l,nz=n[2]/l,L=c.lap,D=(L.r*ny+(J['Lap'+s][2]-J[T][2])*nz)-L.r*.88-.004;if(D<0)p=[0,-D*ny,-D*nz];f=max(0,a-near(max(0,D/max(L.h,.065))))/* it starts to rise a little before it touches, so it never flips */}
  const out=(s=='L'?1:-1)*(c.lap?.x||0)*smooth(.5,1.4,a);p[0]+=out;Q['Lap'+s]=m.ax([1,0,0],-f);mv['Lap'+s]={p};Q['Side'+s]=I;mv['Side'+s]={p:[out,p[1]*.4,0]};up.push(a)}
 for(const[i,s]of['L','R'].entries())Q['Drape'+s]=m.ax([1,0,0],(c.drape||0)*max(smooth(.7,1.2,min(...up)),m.go?0:smooth(.8,1.3,up[i])))}
