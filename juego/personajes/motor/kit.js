// kit.js — modelling helpers. Everything is authored in "sheet pixels", the coordinates of the reference sheets:
// X = distance from the centre line (+ = character's left), Y = down (head top 44, floor 1397), Z = depth (+ = front).
import {Part,add,sub,mul,cross,norm,lerp,mixW} from './mesh.js';
export const H=1354,FLOOR=1397,CX=545;
export const real=([x,y,z])=>[x/H,(FLOOR-y)/H,z/H];
export const lerpP=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
export const cyc=(a,i)=>a[((i%a.length)+a.length)%a.length];
// a mesh under construction: px vertices, quads with planar or strip uv
export class Shape extends Part{
 constructor(name,opt){super(name,opt);this.px=[]}
 add(p,w){this.px.push(p);return this.v(real(p),typeof w=='string'?{[w]:1}:w)}
 ring(pts,w){return pts.map((p,i)=>this.add(p,typeof w=='function'?w(p,i):w))}
 // planar chart pair: name_f / name_b, uv = sheet position
 face(f,chart,tag,flip){if(flip)f=[...f].reverse();const P=f.map(i=>this.px[i]),n=cross(sub(P[2],P[0]),sub(P[3],P[1]));
  // sheet space has Y down, so orientation flips once
  const side=this.sides&&Math.abs(n[0])>Math.abs(n[2]),k=side?'_s':-n[2]>=0?'_f':'_b';
  this.F.push({f,uv:P.map(p=>side?[-p[2],p[1]]:[p[0],p[1]]),chart:typeof chart=='string'?chart+k:chart.name,tag});return this.F.at(-1)}
 // rows of vertex ids, top to bottom; columns run front -> +x -> back -> -x
 loft(rows,chart,o={}){const N=rows[0].length,c=o.open?N-1:N;for(let r=0;r<rows.length-1;r++)for(let i=0;i<c;i++){if(o.skip?.(r,i))continue;const j=(i+1)%N,a=rows[r],b=rows[r+1],q=[a[i],b[i],b[j],a[j]];if(new Set(q).size<4)continue;
   const F=this.face(q,o.strip?{name:o.strip}:chart,{r:r+(o.r0||0),i,...o.tag},o.flip);if(o.strip){const R=rows.length-1,v0=o.v?o.v[r]:r/R,v1=o.v?o.v[r+1]:(r+1)/R,u0=o.u?o.u[i]:i/c,u1=o.u?o.u[i+1]:(i+1)/c;F.uv=o.flip?[[u1,v0],[u1,v1],[u0,v1],[u0,v0]]:[[u0,v0],[u0,v1],[u1,v1],[u1,v0]]}}}
 // close an even ring with a strip of quads (8 -> 3 quads, 4 -> 1)
 cap(r,chart,flip,tag){const n=r.length;for(let i=0;i<n/2-1;i++)this.face([r[i],r[i+1],r[n-2-i],r[n-1-i]],chart,tag,flip)}
 // 12-ring closed with a 3x3 grid whose corners are columns 0,3,6,9; inner = 4 px points [front,+x,back,-x]
 cap12(r,inner,w,chart){const[a,b,c,d]=inner.map(p=>this.add(p,w));for(const q of[[r[0],r[1],a,r[11]],[r[1],r[2],b,a],[r[2],r[3],r[4],b],[r[4],r[5],c,b],[r[5],r[6],r[7],c],[r[7],r[8],d,c],[r[8],r[9],r[10],d],[r[10],r[11],a,d],[a,b,c,d]])this.face(q,chart,{cap:1})}
 // angular tube along a path: pts=[{p,w,t}] w=half width, t=half thickness, side=unit vector of the width; sides=4|6
 blade(pts,wt,chart,o={}){return this.solid(()=>this._blade(pts,wt,chart,o))}
 _blade(pts,wt,chart,o={}){const n=o.sides||4,rows=[];pts.forEach((q,k)=>{const a=pts[Math.max(0,k-1)].p,b=pts[Math.min(pts.length-1,k+1)].p,d=norm(sub(b,a));let s=q.s||o.side||[1,0,0];s=norm(sub(s,mul(d,s[0]*d[0]+s[1]*d[1]+s[2]*d[2])));const u=cross(d,s);
   const r=[];for(let i=0;i<n;i++){const g=i/n*2*Math.PI;r.push(add(q.p,add(mul(s,Math.cos(g)*q.w),mul(u,Math.sin(g)*q.t))))}rows.push(this.ring(r,typeof wt=='function'?p=>wt(p,k):wt))});
  this.loft(rows,chart,{tag:o.tag,flip:!o.flip});this.cap(rows[0],chart,!o.flip,o.tag);this.cap([...rows.at(-1)],chart,!!o.flip,o.tag);return rows}
 box(c,s,wt,chart,o={}){return this.solid(()=>this._box(c,s,wt,chart,o))}
 _box(c,[w,h,d],wt,chart,o={}){const t=o.taper??1,R=(y,k)=>[[0,1],[1,0],[0,-1],[-1,0]].map((_,i)=>{const sx=[1,1,-1,-1][i],sz=[1,-1,-1,1][i];return[c[0]+sx*w/2*k,y,c[2]+sz*d/2*k]});const a=this.ring(R(c[1]-h/2,1),wt),b=this.ring(R(c[1]+h/2,t),wt);this.loft([a,b],chart,{tag:o.tag});this.cap(a,chart,false,o.tag);this.cap(b,chart,true,o.tag)}
 // faceted disc facing +z (n sides, even), e.g. medallions and buckles
 disc(...a){return this.solid(()=>this._disc(...a))}
 _disc(c,rx,ry,d,wt,chart,o={}){const n=o.n||8,R=(k,z)=>Array.from({length:n},(_,i)=>{const g=(i+(o.rot??.5))/n*2*Math.PI;return[c[0]+Math.sin(g)*rx*k,c[1]-Math.cos(g)*ry*k,c[2]+z]});const b=this.ring(R(1,-d/2),wt),f=this.ring(R(o.bevel??.8,d/2),wt);this.loft([b,f],chart,{tag:o.tag,flip:o.flip});this.cap(f,chart,!o.flip,o.tag);this.cap(b,chart,!!o.flip,o.tag)}
 // run a builder that makes a closed solid and turn it right side out if needed
 solid(fn){const k=this.F.length,r=fn();let v=0;for(let i=k;i<this.F.length;i++){const f=this.F[i].f.map(j=>this.P[j]);for(let a=1;a<3;a++){const c=cross(f[a],f[a+1]);v+=f[0][0]*c[0]+f[0][1]*c[1]+f[0][2]*c[2]}}
  if(v<0)for(let i=k;i<this.F.length;i++){const F=this.F[i];F.f=[...F.f].reverse();F.uv=[...F.uv].reverse();if(/_[fb]$/.test(F.chart))F.chart=F.chart.slice(0,-1)+(F.chart.at(-1)=='f'?'b':'f')}return r}
 // cloth with a real inside: every face gets a lining face, open edges are bridged
 line(d,chart){const N=this.normals(),bd=this.boundary(),n0=this.P.length,F0=[...this.F],E=new Map();
  for(const F of F0)F.f.forEach((a,i)=>E.set(a+','+F.f[(i+1)%4],[F.uv[i],F.uv[(i+1)%4],F.chart]));
  for(let i=0;i<n0;i++){const p=this.px[i],n=N[i];this.add([p[0]-n[0]*d,p[1]+n[1]*d,p[2]-n[2]*d],this.W[i])}
  for(const F of F0)this.F.push({f:[0,3,2,1].map(k=>F.f[k]+n0),uv:F.uv.map(()=>[.5,.5]),chart,tag:{...F.tag,inside:1}});
  for(const[a,b]of bd){const[ua,ub,ch]=E.get(a+','+b);this.F.push({f:[b,a,a+n0,b+n0],uv:[ub,ua,ua,ub],chart:ch,tag:{rim:1}})}return this}
 hem(d=4){this.rim(d/H);for(let i=this.px.length;i<this.P.length;i++){const p=this.P[i];this.px.push([p[0]*H,FLOOR-p[1]*H,p[2]*H])}return this}
}
