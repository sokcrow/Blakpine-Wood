// mesh.js — quad mesh container, vector helpers, normals, subdivision, validation. No dependencies.
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
 mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
 cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 len=a=>Math.hypot(...a), norm=a=>{const l=len(a)||1;return mul(a,1/l)},
 lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)],
 clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
// piecewise-linear table lookup: tab=[[x,y],...] ascending x
export const table=(tab,x)=>{if(x<=tab[0][0])return tab[0][1];for(let i=1;i<tab.length;i++)if(x<=tab[i][0]){const[a,b]=[tab[i-1],tab[i]];return lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]))}return tab.at(-1)[1]};
export const mixW=(a,b,t)=>{const o={};for(const k in a)o[k]=(o[k]||0)+a[k]*(1-t);for(const k in b)o[k]=(o[k]||0)+b[k]*t;return o};
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

export class Part{
 constructor(name,opt={}){this.name=name;this.P=[];this.W=[];this.F=[];Object.assign(this,opt)}
 v(p,w){this.P.push(p);this.W.push(w);return this.P.length-1}
 // f: corner indices CCW from outside; uv: matching [u,v] in chart space (0..1, v down); flip reverses for the mirrored side
 q(f,uv,chart,tag,flip){ if(flip){f=[...f].reverse();uv=[...uv].reverse()} this.F.push({f,uv,chart,tag}) }
 normals(){
  const N=this.P.map(()=>[0,0,0]);
  for(const{f}of this.hid?[...this.F,...this.hid]:this.F){const n=cross(sub(this.P[f[2]],this.P[f[0]]),sub(this.P[f[3]??f[1]],this.P[f[1]]));
   for(const i of f)N[i]=add(N[i],n)}
  return N.map(n=>len(n)>1e-14?norm(n):[0,1,0])}
 // outline direction: angle-weighted, lengthened at sharp corners so the ink line keeps its width around hems and tips
 ink(){const N=this.P.map(()=>[0,0,0]),L=this.P.map(()=>[]);
  for(const{f}of this.hid?[...this.F,...this.hid]:this.F){const c=cross(sub(this.P[f[2]],this.P[f[0]]),sub(this.P[f[3]],this.P[f[1]]));if(len(c)<1e-14)continue;const n=norm(c);f.forEach((v,i)=>{const a=norm(sub(this.P[f[(i+1)%4]],this.P[v])),b=norm(sub(this.P[f[(i+3)%4]],this.P[v]));N[v]=add(N[v],mul(n,Math.acos(clamp(dot(a,b),-1,1))));L[v].push(n)})}
  return N.map((n,i)=>{if(len(n)<1e-9)return[0,0,0];n=norm(n);let m=1;for(const q of L[i])m=Math.min(m,dot(n,q));return mul(n,(this.inkW?.[i]??1)/Math.max(.6,m))})}
 boundary(){const m=new Map();for(const{f}of this.F)f.forEach((a,i)=>{const b=f[(i+1)%f.length];m.set(a+','+b,[a,b])});
  return[...m.values()].filter(([a,b])=>!m.has(b+','+a))}
 // cloth thickness: every open edge gets a strip folded back towards the body
 rim(depth){const N=this.normals(),bd=this.boundary(),d=new Map();
  const uvOf=new Map();for(const F of this.F)F.f.forEach((a,i)=>uvOf.set(a+','+F.f[(i+1)%F.f.length],[F.uv[i],F.uv[(i+1)%F.f.length],F.chart]));
  const inn=i=>{if(!d.has(i))d.set(i,this.v(add(this.P[i],mul(N[i],-(typeof depth=='function'?depth(this.P[i]):depth))),this.W[i]));return d.get(i)};
  for(const[a,b]of bd){const[ua,ub,ch]=uvOf.get(a+','+b);this.q([b,a,inn(a),inn(b)],[ub,ua,ua,ub],ch,{rim:1})}}
 // one Catmull-Clark step, carrying skin weights and UVs
 subdivide(){
  const o=new Part(this.name,{color:this.color,layer:this.layer}),P=this.P,E=new Map(),fp=[];
  const key=(a,b)=>a<b?a+','+b:b+','+a, avgW=l=>{const r={};for(const w of l)for(const k in w)r[k]=(r[k]||0)+w[k]/l.length;return r};
  const avg=l=>mul(l.reduce(add,[0,0,0]),1/l.length);
  const vf=P.map(()=>[]),ve=P.map(()=>[]);
  this.F.forEach(({f},i)=>{fp[i]=avg(f.map(k=>P[k]));f.forEach((a,j)=>{const b=f[(j+1)%f.length],k=key(a,b);vf[a].push(i);
   if(!E.has(k)){E.set(k,{a,b,fs:[]});ve[a].push(k);ve[b].push(k)}E.get(k).fs.push(i)})});
  P.forEach((p,i)=>{const es=ve[i].map(k=>E.get(k)),bd=es.filter(e=>e.fs.length!=2);let np=p;
   if(!es.length);else if(bd.length==2){np=add(mul(p,.75),mul(add(...bd.map(e=>P[e.a==i?e.b:e.a])),.125))}
   else if(!bd.length){const n=es.length;np=mul(add(add(avg(vf[i].map(f=>fp[f])),mul(avg(es.map(e=>mul(add(P[e.a],P[e.b]),.5))),2)),mul(p,n-3)),1/n)}
   o.v(np,this.W[i])});
  for(const e of E.values()){const m=mul(add(P[e.a],P[e.b]),.5);
   e.i=o.v(e.fs.length==2?mul(add(add(P[e.a],P[e.b]),add(fp[e.fs[0]],fp[e.fs[1]])),.25):m,avgW([this.W[e.a],this.W[e.b]]))}
  this.F.forEach((F,i)=>{const n=F.f.length,c=o.v(fp[i],avgW(F.f.map(k=>this.W[k]))),m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
   const uc=[0,1].map(k=>F.uv.reduce((s,u)=>s+u[k],0)/n);
   F.f.forEach((a,j)=>{const b=F.f[(j+1)%n],z=F.f[(j+n-1)%n];
    o.q([a,E.get(key(a,b)).i,c,E.get(key(z,a)).i],[F.uv[j],m(F.uv[j],F.uv[(j+1)%n]),uc,m(F.uv[(j+n-1)%n],F.uv[j])],F.chart,F.tag)})});
  return o}
 stats(){const e=new Map(),val=new Map();let q=0,bad=0;
  for(const{f}of this.F){if(f.length==4)q++;f.forEach((a,i)=>{const b=f[(i+1)%f.length],k=a+','+b;if(a==b)return;/* a triangle kept as a quad */if(e.has(k))bad++;e.set(k,1)})}
  let open=0;const bv=new Set();for(const k of e.keys()){const[a,b]=k.split(',');if(!e.has(b+','+a)){open++;bv.add(a);bv.add(b)}}
  const seen=new Set();for(const k of e.keys()){const[a,b]=k.split(',').map(Number),u=a<b?a+','+b:b+','+a;if(seen.has(u))continue;seen.add(u);val.set(a,(val.get(a)||0)+1);val.set(b,(val.get(b)||0)+1)}
  let r=0,t=0;for(const[v,n]of val)if(!bv.has(String(v))){t++;if(n==4)r++}
  let vol=0;for(const{f}of this.F)for(let i=1;i<f.length-1;i++)vol+=dot(this.P[f[0]],cross(this.P[f[i]],this.P[f[i+1]]))/6;
  return{name:this.name,verts:val.size,faces:this.F.length,quads:q,tris:this.F.reduce((s,F)=>s+F.f.length-2,0),open,bad,regular:t?r/t:1,vol}}
}
