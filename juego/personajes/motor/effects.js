// effects.js — library of blow effects: slashes, thrusts, punches, impacts, dust and muzzle flashes.
// Drawn like hand animation: four drawings per blow (growing, full, broken, remains), each one a small mesh of quads with flat colour,
// shown one after the other. The path comes from the weapon or fist itself, so an effect always sits where the blow went.
import {CLIPS,bake,world,turnBy} from './rig.js';
import {hits} from './combat.js';
import {add,sub,mul,dot,cross,len,norm,lerp,mix,clamp,smooth,rng} from './mesh.js';
const TAU=Math.PI*2;
// base colour, colour of the leading edge; jag = how ragged, seg = how many facets (fewer = more angular)
export const STYLES={
 tinta:{n:'Tinta',c:'#0c0b0e',c2:'#b3160f',jag:.5},acero:{n:'Acero',c:'#8d8a87',c2:'#e4dfd6',jag:.25},fuego:{n:'Fuego',c:'#e2521b',c2:'#ffc93c',jag:1.1},hielo:{n:'Hielo',c:'#4fb4e0',c2:'#e6fbff',jag:.35,seg:7},
 rayo:{n:'Rayo',c:'#6a3fd6',c2:'#f4e86a',jag:1.5,seg:11},veneno:{n:'Veneno',c:'#3f8f3a',c2:'#c8f05a',jag:.8},sombra:{n:'Sombra',c:'#2a1a3f',c2:'#8a5cd0',jag:.9},luz:{n:'Luz',c:'#f2c14e',c2:'#fffbe8',jag:.2},
 carmesi:{n:'Carmesí',c:'#7d0f16',c2:'#e8433a',jag:.6},viento:{n:'Viento',c:'#8fcfbd',c2:'#ffffff',jag:.2},petalo:{n:'Pétalo',c:'#e0709a',c2:'#ffe0ea',jag:.4},propio:{n:'A tu gusto',jag:.5}};
export const EFFECTS={tajo:'Tajo',vertical:'Tajo vertical',ascendente:'Tajo ascendente',horizontal:'Tajo horizontal',giro:'Giro',estocada:'Estocada',directo:'Puño directo',gancho:'Gancho',uppercut:'Gancho ascendente',impacto:'Impacto',suelo:'Golpe al suelo',arrastre:'Arrastre de pies',fogonazo:'Fogonazo',disparo:'Disparo',latigazo:'Latigazo'};
// seconds each drawing stays: growing, full, broken, remains
const HOLD=[.035,.075,.07,.08];
const look=fx=>{const s=STYLES[fx?.style]||STYLES.tinta;return{jag:s.jag,seg:s.seg||14,size:fx?.size||1,c:s.c||fx?.color||'#0c0b0e',c2:s.c2||fx?.color2||'#b3160f'}};
// ---- a drawing: vertices, quads, colour of each quad (0 base, 1 edge)
const sheet=()=>({P:[],F:[],C:[]});
// a stroke with a lens section, so it can be seen from any side. at(v) -> [point, width direction, normal], v 0..1; w half width, t half thickness
function stroke(D,n,at,w,t,col){let last=null,first;for(let i=0;i<=n;i++){const v=i/n,[p,a,b]=at(v),x=w(v),y=t(v),r=[add(p,mul(a,x)),add(p,mul(b,y)),sub(p,mul(a,x)),sub(p,mul(b,y))].map(q=>D.P.push(q)-1);
  if(last)for(let k=0;k<4;k++){D.F.push([last[k],r[k],r[(k+1)%4],last[(k+1)%4]]);D.C.push(col((i-.5)/n))}else first=r;last=r}D.F.push(first,[...last].reverse());D.C.push(col(0),col(1))}
const any=d=>{const a=Math.abs(d[1])<.8?[0,1,0]:[1,0,0],u=norm(cross(d,a));return[u,norm(cross(d,u))]};
// straight sliver from a to b, thickest near k
function sliver(D,a,b,w,col,k=.3,flat=1){const d=norm(sub(b,a)),[u,v]=any(d);stroke(D,3,q=>{const s=[0,k,.7,1][Math.round(q*3)];return[mix(a,b,s),u,v]},q=>[.12,1,.6,.06][Math.round(q*3)]*w,q=>[.12,1,.6,.06][Math.round(q*3)]*w*flat,()=>col)}
// ---- slash: a brush stroke made of strands between the tip of the weapon and its handle. path = [{o: tip, i: towards the hand}]
const STRANDS=[// lane from the tip inwards, half width, start, end, where the edge colour begins
 [.045,.042,.10,1,.60],[.13,.050,.0,.985,.70],[.225,.048,.05,.965,.82],[.315,.030,.14,.93,2],[.405,.016,.24,.90,2],[.47,.009,.34,.95,2],[.56,.007,.48,.88,2],[-.035,.008,.32,1,.0]];
function slash(D,path,L,st,rnd,o={}){if(!path.bowl){bowl(path);path.bowl=1}const N=path.length-1,at=u=>{const x=clamp(u)*N,i=Math.min(N-1,Math.floor(x)),k=x-i;return{o:mix(path[i].o,path[i+1].o,k),i:mix(path[i].i,path[i+1].i,k)}},body=u=>(.12+.88*smooth(0,.55,u))*(1-.30*smooth(.8,1,u)),wide=o.wide||1;
 const cut=[[0,.62,1,8],[0,1,1,8],[.42,1,.66,7],[.72,1,.42,4]][st];
 STRANDS.forEach(([c,w,s,e,edge],j)=>{if(j>=cut[3]&&j!=7||st==3&&j==7)return;const r=rnd();s=Math.max(s,cut[0]+(st>1?r*.16:0));e=Math.min(e,cut[1]);if(st==3)e-=r*.06;if(e-s<.08)return;const n=Math.max(3,Math.round((e-s)*L.seg)),noise=Array.from({length:n+1},()=>(rnd()-.5)*L.jag*.030);
  stroke(D,n,v=>{const u=lerp(s,e,v),q=at(u),a=sub(q.i,q.o),b=body(u),x=u-.02,z=u+.02,t=norm(sub(at(z).o,at(x).o)),al=norm(a),nn=norm(cross(t,al));return[add(q.o,mul(a,(c*b+noise[Math.round(v*n)]*(v>0&&v<1?1:0))*wide)),al,nn]},
   v=>{const u=lerp(s,e,v),q=at(u);return len(sub(q.i,q.o))*w*wide*cut[2]*body(u)*Math.max(.04,Math.min(1,v*3.2,(1-v)*(st==1&&j<3?9:4)))},v=>{const u=lerp(s,e,v),q=at(u);return Math.max(.0016,len(sub(q.i,q.o))*w*.34*wide*body(u)*Math.min(1,v*3,(1-v)*4))},v=>lerp(s,e,v)>edge?1:0)})}
// ---- speed lines along d around the axis through p; back / front = how far they reach
function lines(D,p,d,L,st,rnd,o){const[u,v]=any(d),n=Math.round((o.n||14)*[.5,1,.7,.35][st]),k=[1,1,.7,.45][st],sh=[0,0,-.03,-.07][st];for(let i=0;i<n;i++){const g=(i+rnd()*.7)/n*TAU,r=o.r*(.35+.65*rnd()),s=lerp(-o.back,o.front*.35,rnd())+sh,l=lerp(.35,1,rnd())*(o.back+o.front)*.62*(st?1:.6),q=add(p,add(mul(u,Math.cos(g)*r),mul(v,Math.sin(g)*r)));sliver(D,add(q,mul(d,s)),add(q,mul(d,Math.min(s+l,o.front))),(o.w||.0052)*k*(.6+.8*rnd()),i%4==1?1:0,.45)}}
// ---- burst: splash of spikes and drops at p, thrown along d
function burst(D,p,d,L,st,rnd,o={}){const R=(o.r||.15)*L.size,[u,v]=any(d),n=o.n||11,open=o.open??.42;if(st==0)return;
 if(st<3)for(let i=0;i<n;i++){const g=(i+rnd()*.6)/n*TAU,l=R*(.55+.75*rnd()),dir=norm(add(add(mul(u,Math.cos(g)),mul(v,Math.sin(g))),mul(d,open*(rnd()*1.6-.3)))),r0=st==1?R*.16:R*(.55+.25*rnd()),w=R*(.085+.075*rnd())*(st==1?1:.55);sliver(D,add(p,mul(dir,r0)),add(p,mul(dir,r0+l*(st==1?1:.62))),w,i%3==0?1:0,.24,.5)}
 for(let i=0,m=[0,6,8,6][st];i<m;i++){const g=rnd()*TAU,dir=norm(add(add(mul(u,Math.cos(g)),mul(v,Math.sin(g))),mul(d,rnd()*.9))),r=R*[0,1.25,1.5,1.8][st]*(.8+.4*rnd()),l=R*(.10+.12*rnd());sliver(D,add(p,mul(dir,r)),add(p,mul(dir,r+l)),R*.045*(.6+rnd()),i%3==0?1:0,.5)}}
// feet that push the ground: low lines and chips behind the front foot
function drag(D,p,d,L,st,rnd){const n=[3,7,5,3][st];for(let i=0;i<n;i++){const x=(rnd()-.5)*.07,y=.012+rnd()*.17,s=.02+rnd()*.05+[0,0,.03,.07][st],l=(.08+.16*rnd())*[.6,1,.8,.5][st],a=[p[0]+x,y,p[2]];sliver(D,sub(a,mul(d,s)),sub(a,mul(d,s+l)),.0042*[1,1,.7,.5][st],0,.3)}if(st)for(let i=0;i<4;i++){const a=[p[0]+(rnd()-.5)*.10,.010+rnd()*.03*st,p[2]-.05-rnd()*.08*st];sliver(D,a,add(a,[0,.02,-.02]),.006/st,0,.5)}}
// ---- where the blow goes
const samples=(ch,B,t0,t1,f,n=26)=>Array.from({length:n+1},(_,i)=>f(world(ch,B,lerp(t0,t1,i/n)/B.dur)));
// even steps along the tip's way; still ends are left out
const even=(p,n=16)=>{const s=[0];for(let i=1;i<p.length;i++)s.push(s[i-1]+len(sub(p[i].o,p[i-1].o)));const T=s.at(-1)||1e-6;let i=0;return Object.assign(Array.from({length:n+1},(_,k)=>{const x=k/n*T;while(i<p.length-2&&s[i+1]<x)i++;const q=clamp((x-s[i])/(s[i+1]-s[i]||1));return{o:mix(p[i].o,p[i+1].o,q),i:mix(p[i].i,p[i+1].i,q)}}),{L:T})};
// a level sweep would be a line from the side: its inner rim drops, like the wall of a bowl
const bowl=p=>{let n=[0,0,0];const c=mul(p.reduce((a,q)=>add(a,q.i),[0,0,0]),1/p.length);for(let i=1;i<p.length;i++)n=add(n,cross(sub(p[i-1].o,c),sub(p[i].o,c)));const k=smooth(.55,.95,Math.abs(norm(n)[1]))*.75;if(k)for(const q of p){const a=sub(q.i,q.o),l=len(a);q.i=add(q.o,mul(norm(add(norm(a),[0,-k,0])),l))}return p};
// every drawing of one clip: [{name,t0,t1 (0-1 of the clip),P,F,C}]
const cache=new WeakMap();
export function effects(ch,clip){const C=CLIPS[clip],fx=ch.fx;if(C?.fx==null||fx?.on===false)return[];let m=cache.get(ch);if(!m)cache.set(ch,m={});if(m[clip])return m[clip];
 const g=ch.grip,B=bake(ch,clip),L=look(fx),out=[],W=g?.side&&'Weapon'+g.side,s=g?.side=='L'?1:-1;
 hits(g,C.fx,ch.shape).forEach((h,hi)=>{const parts=[],rs=hi*97+(h.k?.length||3)*31+7,shot=h.shot;
  if(h.fist){const b=h.fist,foot=b[0]=='F'&&b[1]=='o',pt=w=>{const p=add(w.X[b],turnBy(w.G[b],foot?[0,-.02,.05]:[(b.at(-1)=='L'?1:-1)*.012,-.022,0]));return{o:p,c:w.X.Chest}},raw=samples(ch,B,h.t0-(foot?0:.01),h.t1+.012,pt),end=raw.at(-1).o,d=norm(sub(end,raw[h.type=='recto'?8:18].o));
   if(h.type=='recto'){parts.push((D,st,r)=>lines(D,add(end,mul(d,.02)),d,L,st,r,{back:.30,front:.05,r:.052*L.size,n:15}))}
   else{const c=mix(raw[0].c,raw.at(-1).c,.5),p=even(raw.map((q,i)=>{const a=raw[Math.max(0,i-1)].o,z=raw[Math.min(raw.length-1,i+1)].o,t=norm(sub(z,a)),v=sub(c,q.o),w=norm(sub(v,mul(t,dot(v,t))));return{o:sub(q.o,mul(w,.035*L.size)),i:add(q.o,mul(w,.150*L.size))}}));parts.push((D,st,r)=>slash(D,p,L,st,r,{wide:1.05}))}
   const pw=foot?.12:h.type=='recto'&&b.at(-1)=='L'?.085:.15;parts.push((D,st,r)=>burst(D,add(end,mul(d,.035)),d,L,st,r,{r:pw}))}
  else{const rope=g.links,top=rope?w=>{const n=g.links.length-1;return add(w.X['Gear'+n],turnBy(w.G['Gear'+n],[0,g.links[n]-g.links[n-1],0]))}:g.kind=='arco'||h.k=='red'?w=>w.X[W]:w=>add(w.X[W],turnBy(w.G[W],[0,g.up,0])),reach=clamp(g.up*.62,.17,.44)*L.size,
    pt=w=>{const o=top(w),b=w.X[W],a=norm(sub(b,o));return{o,i:add(o,mul(a,Math.min(reach,rope?.26:1)))}},raw=samples(ch,B,h.t0,h.t1+.015,pt),end=raw.at(-1),w1=world(ch,B,(h.t1+.01)/B.dur),ax=norm(sub(end.o,end.i));
   if(shot){const w=world(ch,B,h.t1/B.dur),d=g.kind=='arco'?turnBy(w.G[W],[s,0,0]):shot==2?[0,0,1]:turnBy(w.G[W],[0,1,0]),p=shot==2||g.kind=='arco'?w.X[W]:top(w);if(/fusil|pistola/.test(g.kind))parts.push((D,st,r)=>flash(D,p,d,L,st,r));else parts.push((D,st,r)=>lines(D,add(p,mul(d,.10)),d,L,st,r,{back:.05,front:.55,r:.035*L.size,n:12}))}
   else{const go=sub(end.o,raw[0].o),adv=dot(go,ax),p=even(raw),ax0=norm(sub(raw[0].o,raw[0].i)),thrust=dot(ax0,ax)>.80&&adv>.05,b=g.blunt;
    if(thrust){parts.push((D,st,r)=>lines(D,end.o,ax,L,st,r,{back:Math.min(.62,g.up+.22),front:.14,r:.060*L.size,n:18,w:.0058}));parts.push((D,st,r)=>burst(D,add(end.o,mul(ax,.02)),ax,L,st,r,{r:.07,n:7,open:-.9}))}
    else{parts.push((D,st,r)=>slash(D,p,L,st,r,{wide:b?1.12:1}));if(b||g.kind=='latigo'){const d=norm(sub(end.o,raw[18].o)),low=end.o[1]<.12;parts.push((D,st,r)=>burst(D,low?[end.o[0],.02,end.o[2]]:end.o,low?[0,1,0]:d,L,st,r,{r:g.kind=='latigo'?.10:.17,open:low?.9:.42}))}}}}
  // the front foot, when the blow comes with a step
  if(!shot){const a=world(ch,B,Math.max(0,h.t0)/B.dur),z=world(ch,B,(h.t1+.02)/B.dur);for(const f of['FootL','FootR']){if(h.fist==f)continue;const v=sub(z.X[f],a.X[f]);if(v[2]>.05)parts.push((D,st,r)=>drag(D,z.X[f],[0,0,1],L,st,r))}}
  let t=shot?h.t1:Math.max(0,h.t1-HOLD[0]-.012);for(let st=shot?1:0;st<4;st++){const D=sheet();parts.forEach((f,i)=>f(D,st,rng(rs+i*13+(st>1?st:1)*5)));const t1=t+HOLD[st];if(D.F.length)out.push({name:`${clip} ${hi+1}.${st+1}`,t0:t/B.dur,t1:Math.min(1,t1/B.dur),P:D.P,F:D.F,C:D.C.map(c=>c?L.c2:L.c)});t=t1}});
 return m[clip]=out}
function flash(D,p,d,L,st,rnd){const[u,v]=any(d);if(st<3)for(let i=0;i<9;i++){const g=(i+rnd()*.5)/9*TAU,k=i%2?.30:.75,dir=norm(add(d,add(mul(u,Math.cos(g)*k),mul(v,Math.sin(g)*k)))),l=(i%2?.20:.09)*(.8+.5*rnd())*L.size*(st==1?1:.6),r=st==1?.004:.05;sliver(D,add(p,mul(dir,r)),add(p,mul(dir,r+l)),(st==1?.013:.006)*L.size,i%2?0:1,.3)}lines(D,p,d,L,st,rnd,{back:0,front:.42,r:.022,n:7,w:.004})}
// ---- the library on its own: each effect along a model path, for use in any engine. Origin on the floor under the attacker, facing +z
const curve=(f,R=.30)=>even(Array.from({length:33},(_,i)=>{const[p,c]=f(i/32),a=norm(sub(c,p));return{o:p,i:add(p,mul(a,R))}}));
const C0=[0,.62,.10],ring=(a0,a1,tilt,r,turn=0)=>curve(t=>{const a=lerp(a0,a1,t),x=Math.sin(a)*r,y=Math.cos(a)*r*Math.sin(tilt),z=Math.cos(a)*r*Math.cos(tilt),c=Math.cos(turn),s=Math.sin(turn);return[add(C0,[x*c-y*s,x*s+y*c,z]),C0]});
// vertical wheel in the plane of advance; a = 0 up, positive = forward
const wheel=(a0,a1,r,x=0,R)=>curve(t=>{const a=lerp(a0,a1,t);return[add(C0,[x*(1-2*t),Math.cos(a)*r,Math.sin(a)*r]),C0]},R);
const LIB={tajo:(D,s,L,r)=>slash(D,ring(-2.1,1.5,0,.62,-.7),L,s,r),vertical:(D,s,L,r)=>slash(D,wheel(-1.0,2.25,.60),L,s,r),ascendente:(D,s,L,r)=>slash(D,wheel(2.7,-.5,.60),L,s,r),horizontal:(D,s,L,r)=>slash(D,ring(-1.9,1.9,.18,.62),L,s,r),giro:(D,s,L,r)=>slash(D,ring(-3.6,2.3,.12,.62),L,s,r),
 estocada:(D,s,L,r)=>{const p=[0,.62,.75];lines(D,p,[0,0,1],L,s,r,{back:.70,front:.14,r:.06*L.size,n:18,w:.0058});burst(D,p,[0,0,1],L,s,r,{r:.07,n:7,open:-.9})},
 directo:(D,s,L,r)=>{const p=[0,.70,.48];lines(D,p,[0,0,1],L,s,r,{back:.32,front:.05,r:.052*L.size,n:15});burst(D,p,[0,0,1],L,s,r)},
 gancho:(D,s,L,r)=>{const q=ring(-2.2,.25,.10,.42);slash(D,q,L,s,r,{wide:.7});burst(D,q.at(-1).o,[.9,0,.4],L,s,r)},
 uppercut:(D,s,L,r)=>{const q=wheel(2.7,.55,.40);slash(D,q,L,s,r,{wide:.7});burst(D,q.at(-1).o,[0,1,.2],L,s,r)},
 impacto:(D,s,L,r)=>burst(D,[0,.62,0],[0,0,1],L,s,r,{r:.20,n:13}),suelo:(D,s,L,r)=>{burst(D,[0,.02,0],[0,1,0],L,s,r,{r:.22,n:13,open:.9});for(let i=0;i<5;i++)drag(D,[Math.sin(i)*.08,0,Math.cos(i)*.08],norm([Math.sin(i*1.26),0,Math.cos(i*1.26)]),L,s,r)},
 arrastre:(D,s,L,r)=>drag(D,[0,0,0],[0,0,1],L,s,r),fogonazo:(D,s,L,r)=>flash(D,[0,.70,.4],[0,0,1],L,s,r),disparo:(D,s,L,r)=>lines(D,[0,.70,.4],[0,0,1],L,s,r,{back:.05,front:.60,r:.035*L.size,n:12}),
 latigazo:(D,s,L,r)=>{const q=curve(t=>{const a=lerp(-1.3,1.5,t);return[add([0,.66,.1],[.12*Math.sin(t*6),Math.cos(a)*.42,Math.sin(a)*(.42+.40*t)]),[0,.66,.2]]},.16);slash(D,q,L,s,r,{wide:.8});burst(D,q.at(-1).o,[0,-.3,1],L,s,r,{r:.10})}};
// one library effect as a tiny scene: the four drawings and their times, scaled to metres for someone 1.70 m tall
export function effect(type,fx={}){const L=look(fx),o=[],dur=.9;let t=.12;for(let st=0;st<4;st++){const D=sheet();LIB[type](D,st,L,rng(type.length*17+(st>1?st:1)*5));const t1=t+HOLD[st]*1.15;if(D.F.length)o.push({name:EFFECTS[type]+' '+(st+1),t0:t/dur,t1:t1/dur,P:D.P,F:D.F,C:D.C.map(c=>c?L.c2:L.c)});t=t1}return{name:EFFECTS[type],dur,sheets:o,scale:1.7}}
