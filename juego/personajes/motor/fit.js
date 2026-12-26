// fit.js — clothes in layers never show through each other. From the outermost layer inwards, whatever pokes out of the
// cloth over it is pulled back under it, and takes that cloth's skin weights so both keep moving together.
import {H} from './kit.js';
import {add,sub,mul,dot,cross,norm} from './mesh.js';
const SOFTB=/^(Skirt|Cape|Pendant)/,INNER=/^(Cuerpo|Torso|Pantalón|Chaleco|Vestido|Falda|Enagua|Calcetas|Peto|Tabardo|Cintur|Fajín|Cors|Faja)/;
// what wraps the body closely enough to hide the layer below; straps, wings and charms do not
const OUTER=/^(Torso|Pantalón|Chaleco|Vestido|Falda|Calcetas|Calzado|Peto|Tabardo|Poncho|Bomber|Frac|Saco|Abrigo|Gabardina|Chaqueta|Capelina|Esclavina|Sobrefalda|Faldar|Quijotes|Grebas|Rodilleras|Brazales|Avambrazos|Guanteletes|Codales|Faldón|Delantal|Hombreras)/;
// pairs where the lower number is worn on top, or where both lie side by side
const APART=(a,b)=>/^(Peto|Faldar)$/.test(b)&&/^(Tabardo|Vestido|Cintur|Fajín|Faja|Cors|Falda)/.test(a)||b=='Calzado'&&!/^(Cuerpo|Calcetas)$/.test(a)||/^(Delantal|Sobrefalda)$/.test(b)&&a!='Vestido';
const CELL=30/H;
function grid(p){const m=new Map(),T=[];for(const F of p.F){if(F.tag?.inside||F.tag?.rim)continue;const q=F.f.map(i=>p.P[i]);for(const t of[[0,1,2],[0,2,3]]){const a=q[t[0]],e1=sub(q[t[1]],a),e2=sub(q[t[2]],a),n=cross(e1,e2),l=Math.hypot(...n);if(l<1e-10)continue;const k=T.push({a,e1,e2,n:mul(n,1/l),i:t.map(j=>F.f[j])})-1,lo=[0,1,2].map(c=>Math.floor(Math.min(a[c],a[c]+e1[c],a[c]+e2[c])/CELL)),hi=[0,1,2].map(c=>Math.floor(Math.max(a[c],a[c]+e1[c],a[c]+e2[c])/CELL));
   for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){const c=x*1e6+y*1e3+z;m.has(c)?m.get(c).push(k):m.set(c,[k])}}}
 return{p,m,T}}
// nearest crossing of the line p + n·t, for t between -D and R, with a face that looks the same way
function hit(G,p,n,D,R){const A=add(p,mul(n,-D)),B=add(p,mul(n,R)),lo=[0,1,2].map(c=>Math.floor(Math.min(A[c],B[c])/CELL)),hi=[0,1,2].map(c=>Math.floor(Math.max(A[c],B[c])/CELL));let best=null;const seen=new Set();
 for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){const l=G.m.get(x*1e6+y*1e3+z);if(l)for(const k of l){if(seen.has(k))continue;seen.add(k);const t=G.T[k];if(dot(t.n,n)<.3)continue;
   const h=cross(n,t.e2),d=dot(t.e1,h);if(Math.abs(d)<1e-12)continue;const s=sub(p,t.a),u=dot(s,h)/d;if(u<-.001||u>1.001)continue;const q=cross(s,t.e1),v=dot(n,q)/d;if(v<-.001||u+v>1.001)continue;const w=dot(t.e2,q)/d;if(w<-D||w>R)continue;if(!best||Math.abs(w)<Math.abs(best.t))best={t:w,u,v,k:t}}}
 return best}
export function settle(parts){
 // a rope or sash that hangs in front is brought forward until the skirt behind it is clear
 for(const p of parts)if(/^Caída/.test(p.name)){const G=parts.filter(g=>/^(Vestido|Falda|Pantalón|Sobrefalda|Tabardo|Faldar)$/.test(g.name)).map(grid),R=new Map(),z=[0,0,1],k=q=>Math.round(q[1]*H/14);for(const q of p.P)for(const g of G){const h=hit(g,q,z,0,60/H);if(h)R.set(k(q),Math.max(R.get(k(q))||0,h.t+3/H))}
  for(const q of p.P)q[2]+=Math.max(R.get(k(q)-1)||0,R.get(k(q))||0,R.get(k(q)+1)||0)}
 // a belt or sash goes around whatever it ties, however thick: each side moves out until it clears the cloth
 for(const p of parts)if(/^(Cintur|Fajín|Faja|Cors|Obi)/.test(p.name)){const G=parts.filter(g=>/^(Peto|Vestido|Sobrefalda|Torso|Falda|Pantalón)$/.test(g.name)).map(grid),N=24,R=new Array(N).fill(0),b=q=>((Math.round(Math.atan2(q[0],q[2])/(2*Math.PI)*N)%N)+N)%N;
  for(const q of p.P){const n=norm([q[0],0,q[2]]);for(const g of G){const h=hit(g,q,n,8/H,34/H);if(h&&h.t>-3/H)R[b(q)]=Math.max(R[b(q)],h.t+4/H)}}
  if(R.some(v=>v>0))for(const q of p.P){const k=b(q),d=Math.max(R[k],R[(k+1)%N],R[(k+N-1)%N]),n=norm([q[0],0,q[2]]);q[0]+=n[0]*d;q[2]+=n[2]*d}}
 const L=parts.filter(p=>OUTER.test(p.name)||INNER.test(p.name)).sort((a,b)=>(b.layer??0)-(a.layer??0)),done=[];
 for(const p of L){const over=done.filter(g=>(g.p.layer??0)>(p.layer??0));if(INNER.test(p.name)&&over.length){const N=p.normals(),skin=p.name=='Cuerpo',use=new Set();
   for(const F of p.F){const z=F.tag?.z;if(skin&&/cabeza|oreja|papada|mano/.test(z))continue;for(const i of F.f)use.add(i)}if(skin)for(const F of p.F)if(/cabeza|oreja|papada|mano/.test(F.tag?.z))for(const i of F.f)use.delete(i);
   for(const g of over){if(APART(p.name,g.p.name))continue;const hang=/^(Poncho|Capelina|Esclavina|Sobrefalda|Delantal|Faldón)/.test(g.p.name),D=(hang?44:22)/H,m=(skin?4:g.p.name=='Faldar'?7:hang?5:2.2)/H,cov=new Map(),W=g.p.W;
    const same=(w,h)=>{let s=0;for(const j of h.k.i)for(const b in w)if(W[j][b])s+=Math.min(w[b],W[j][b])/3;return s>.12||hang};
    for(const i of use){const h=hit(g,p.P[i],N[i],D,16/H);if(h&&same(p.W[i],h))cov.set(i,h)}
    if(!cov.size)continue;
    for(const[i,h]of cov){if(h.t<m)p.P[i]=add(p.P[i],mul(N[i],h.t-m));
     // the same weights as the cloth above it, unless that cloth hangs loose
     const w={};let ok=1;h.k.i.forEach((j,c)=>{const f=[1-h.u-h.v,h.u,h.v][c];for(const b in W[j]){if(SOFTB.test(b)&&W[j][b]>.02)ok=0;w[b]=(w[b]||0)+W[j][b]*Math.max(0,f)}});if(ok){const s=Object.values(w).reduce((a,v)=>a+v,0);for(const b in w)w[b]/=s;p.W[i]=w}}
    // between corners too: the middle of a face may still cut through a hollow
    for(let k=0;k<2;k++){const push=new Map();for(const F of p.F){if(!F.f.some(i=>cov.has(i))||F.f.some(i=>!use.has(i)))continue;const q=F.f.map(i=>p.P[i]),n=norm(cross(sub(q[2],q[0]),sub(q[3],q[1])));for(const c of[[.25,.25,.25,.25],[.5,.5,0,0],[0,.5,.5,0],[0,0,.5,.5],[.5,0,0,.5]]){const x=[0,1,2].map(a=>q.reduce((s,v,j)=>s+v[a]*c[j],0)),h=hit(g,x,n,D*.7,m);if(h&&h.t<m*.6)F.f.forEach((i,j)=>{if(c[j]&&cov.has(i)){const d=m-h.t,o=push.get(i);if(!o||d>o[1])push.set(i,[n,d])}})}}
     for(const[i,[n,d]]of push)p.P[i]=add(p.P[i],mul(n,-d))}}}
  if(OUTER.test(p.name))done.push(grid(p))}
 // beards and necklaces lie on whatever is worn on the chest: each lock or tooth comes forward in one piece, bending where the cloth bends
 for(const p of parts)if(/^(Barba|collar_)/.test(p.name)){const G=parts.filter(g=>/^(Cuerpo|Torso|Vestido|Chaleco|Peto|Tabardo|Poncho|Bomber|Frac|Saco|Abrigo|Gabardina|Chaqueta|Capelina|Esclavina|Capa|Cuello|Gola|gorguera)/.test(g.name)).map(grid),up=p.P.map((_,i)=>i),root=i=>{while(up[i]!=i)i=up[i]=up[up[i]];return i};
  for(const F of p.F)for(const i of F.f)up[root(i)]=root(F.f[0]);const R=new Map(),key=(i,d=0)=>root(i)*1000+Math.round(p.px[i][1]/12)+d;
  p.P.forEach((q,i)=>{if(p.px[i][1]<300)return;for(const g of G){const h=hit(g,q,[0,0,1],2/H,75/H);if(h)R.set(key(i),Math.max(R.get(key(i))||0,h.t+3/H))}});
  if(R.size)p.P.forEach((q,i)=>{if(p.px[i][1]>=296)q[2]+=Math.max(R.get(key(i,-1))||0,R.get(key(i))||0,R.get(key(i,1))||0)})}}
