// fae.js — wings of the fairies: thin sheets one can see through, on four roots between the shoulder blades. They are modelled
// open and turn on bones of their own, stiff at the root and soft at the tip. The see-through part is painted in the texture:
// a pale membrane, firm veins and a firm edge. Sheet pixels like the rest; outlines are [out, up] from the root.
import {clamp,lerp,add,mul,sub,smooth} from './mesh.js';
import {Shape} from './kit.js';
import * as D from './paint.js';
const{poly,line,tone}=D,both=f=>{f(1,'L');f(-1,'R')};
export const FAEBONES=[...'LR'].flatMap(s=>['FaeUp','FaeUpTip','FaeLow','FaeLowTip'].map(b=>b+s)),FAEUP={};
for(const s of'LR')Object.assign(FAEUP,{['FaeUp'+s]:'Chest',['FaeUpTip'+s]:'FaeUp'+s,['FaeLow'+s]:'Chest',['FaeLowTip'+s]:'FaeLow'+s});
// colours of each element: membrane, inside and veins, edge
export const FAE={flores:{n:'flores',c:['#f29ac6','#fff0c4','#a8437c']},fuego:{n:'fuego',c:['#ff8a3c','#ffe79a','#b8321e']},hielo:{n:'hielo',c:['#86cdf2','#f2fdff','#3f7fb8']},luz:{n:'luz',c:['#ffe07a','#fffdf0','#c8902e']}};
/* a sheet: its front edge and its back edge, from root to tip, with as many points each. a: how much the membrane covers.
   up and low: sheets of the upper and the lower wing. beat: how it flies (beats a second, width of the beat) */
const S=(f,b,o={})=>({f,b,...o});
export const FAEWINGS={
 clasica:{n:'de hada, clásicas',a:.42,beat:[4,.42],up:[S([[0,14],[52,104],[118,212],[204,310],[296,366],[386,376],[446,340]],[[0,-14],[98,-4],[206,12],[310,56],[396,130],[448,222],[462,300]])],low:[S([[0,12],[80,20],[162,10],[236,-26],[286,-86],[296,-152]],[[0,-14],[10,-84],[44,-160],[104,-220],[178,-242],[250,-214]])]},
 libelula:{n:'de libélula',a:.34,beat:[6,.30],up:[S([[0,9],[110,92],[226,168],[340,228],[440,264],[508,268]],[[0,-9],[118,30],[240,84],[358,144],[456,200],[520,244]])],low:[S([[0,8],[112,22],[228,18],[336,-4],[420,-34],[462,-62]],[[0,-10],[92,-48],[204,-88],[318,-110],[410,-108],[462,-84]])]},
 hoja:{n:'de hoja',a:.50,beat:[4,.42],up:[S([[0,12],[40,112],[112,216],[206,306],[316,372],[442,420]],[[0,-12],[102,6],[206,62],[298,150],[372,262],[446,408]])],low:[S([[0,10],[84,6],[166,-28],[236,-90],[286,-176],[316,-286]],[[0,-12],[20,-82],[68,-150],[138,-204],[222,-244],[308,-290]])]},
 petalos:{n:'de pétalos',a:.56,beat:[3,.52],up:[S([[0,10],[34,112],[94,212],[170,282],[238,300],[290,286]],[[0,-8],[86,46],[166,104],[238,164],[288,222],[304,268]]),S([[0,8],[92,68],[192,122],[290,146],[368,130],[402,98]],[[0,-12],[110,-20],[214,-16],[308,8],[376,46],[406,82]])],low:[S([[0,8],[76,-4],[156,-34],[222,-84],[248,-136],[240,-168]],[[0,-12],[36,-74],[88,-132],[150,-172],[204,-188],[234,-180]]),S([[-2,-4],[30,-66],[72,-136],[104,-206],[104,-262],[88,-284]],[[-8,-14],[-2,-86],[6,-160],[24,-228],[52,-274],[78,-288]])]},
 mariposa:{n:'de mariposa',a:.62,spots:1,beat:[2.4,.66],up:[S([[0,16],[56,128],[138,244],[242,336],[358,386],[462,380]],[[0,-16],[116,-12],[240,-4],[352,44],[440,140],[486,290]])],low:[S([[0,12],[92,20],[188,14],[272,-22],[322,-88],[326,-150]],[[0,-14],[14,-94],[56,-180],[124,-250],[212,-270],[292,-222]])]},
 monarca:{n:'de monarca',a:.92,rim:1,spots:2,beat:[2.4,.66],up:[S([[0,16],[58,138],[146,258],[256,348],[374,388],[474,366]],[[0,-16],[116,-10],[232,-6],[332,34],[412,124],[476,288]])],low:[S([[0,12],[98,22],[198,12],[280,-34],[322,-104],[318,-170]],[[0,-14],[10,-98],[52,-186],[122,-254],[208,-276],[284,-236]])]},
 cola:{n:'de mariposa con cola',a:.70,rim:.6,spots:1,beat:[2.4,.62],up:[S([[0,14],[50,124],[134,244],[242,342],[364,406],[474,430]],[[0,-16],[114,-14],[228,-8],[328,46],[416,176],[492,412]])],low:[S([[0,12],[92,14],[184,-10],[246,-70],[262,-148],[238,-216],[246,-292],[274,-372]],[[0,-14],[8,-90],[36,-164],[86,-222],[146,-250],[194,-258],[224,-310],[262,-380]])]},
 llama:{n:'de llama',a:.62,beat:[3,.46],up:[S([[0,10],[22,122],[86,226],[150,300],[184,382],[176,470]],[[0,-6],[78,72],[156,148],[214,226],[226,318],[184,468]]),S([[0,8],[86,86],[190,150],[284,196],[350,260],[388,344]],[[0,-8],[108,26],[222,66],[322,120],[386,204],[394,340]]),S([[0,4],[104,28],[212,38],[308,56],[384,96],[440,154]],[[0,-14],[106,-26],[218,-28],[322,-6],[404,52],[446,148]])],low:[S([[0,8],[84,-10],[164,-44],[224,-98],[270,-150],[330,-184]],[[0,-10],[54,-62],[122,-116],[190,-160],[258,-186],[328,-192]]),S([[-2,-2],[36,-74],[86,-144],[118,-216],[146,-282],[196,-336]],[[-8,-14],[2,-94],[24,-174],[60,-248],[112,-308],[190,-344]])]},
 cristal:{n:'de cristal',a:.50,cut:1,beat:[5,.34],up:[S([[0,10],[56,150],[128,306],[178,440]],[[0,-6],[98,112],[178,272],[186,436]]),S([[0,8],[126,104],[270,214],[402,300]],[[0,-8],[164,48],[310,152],[408,290]]),S([[0,4],[120,30],[248,52],[366,60]],[[0,-12],[130,-22],[262,-2],[370,50]])],low:[S([[0,8],[108,-16],[212,-70],[298,-142]],[[0,-12],[72,-78],[182,-128],[290,-150]]),S([[-2,-2],[48,-92],[96,-196],[120,-306]],[[-8,-14],[6,-114],[52,-220],[112,-312]])]}};
export const FAEWING_LIST=Object.keys(FAEWINGS);
export const faeOf=s=>s.race.type=='hada'&&s.race.faeWing!='ninguna'?FAEWINGS[s.race.faeWing]:null;
const at=(L,t)=>{const x=clamp(t)*(L.length-1),i=Math.min(L.length-2,Math.floor(x));return L[i].map((v,k)=>lerp(v,L[i+1][k],x-i))},mid=(q,t,v)=>at(q.f,t).map((x,k)=>lerp(x,at(q.b,t)[k],v));
const dark=(x,p,c)=>poly(x,p,c);
// one sheet, drawn flat. First what one can see through, then what stays firm
function membrane(x,q,W,[c,c2,c3],low){const out=[...q.f,...[...q.b].reverse()],all=a=>{x.fillRect(-900,-900,1800,1800)},n=8,ring=(k,t0=.42)=>out.map(p=>{const m=mid(q,t0,.5);return m.map((v,i)=>v+(p[i]-v)*k)});
 x.save();x.globalCompositeOperation='copy';x.globalAlpha=W.a;x.fillStyle=c;all();x.restore();
 // light gathers at the root and towards the middle, in flat steps
 x.save();x.globalCompositeOperation='source-atop';x.globalAlpha=.55;x.fillStyle=tone(c,.84);poly(x,[...q.b.map(p=>p),...[...q.b].reverse().map((p,i,l)=>mid(q,1-i/(l.length-1),.72))],x.fillStyle);x.globalAlpha=.60;poly(x,[...Array.from({length:n},(_,i)=>mid(q,i/(n-1)*.66,.18)),...Array.from({length:n},(_,i)=>mid(q,(1-i/(n-1))*.66,.64))],c2);x.globalAlpha=.5;poly(x,[...Array.from({length:n},(_,i)=>mid(q,i/(n-1)*.38,.20)),...Array.from({length:n},(_,i)=>mid(q,(1-i/(n-1))*.38,.62))],tone(c2,1.5));x.restore();
 x.save();
 if(W.rim){const k=.13*W.rim+.05,In=t=>1-k*1.15*smooth(.25,1,t);const N=16,F=Array.from({length:N},(_,i)=>i/(N-1)*In(1)),a=F.map((t,i)=>mid(q,t,k*.9*smooth(0,.3,t)+(i%2)*.02)),b=F.map((t,i)=>mid(q,t,1-k*1.25*smooth(.05,.4,t)-(i%2)*.035));x.globalAlpha=.94;x.beginPath();x.rect(-900,-900,1800,1800);[...a,...b.reverse()].forEach((p,i)=>x[i?'lineTo':'moveTo'](...p));x.closePath();x.fillStyle=c3;x.fill('evenodd')}
 // veins: they leave the root and open like a fan; a dragonfly's are crossed by many small ones
 x.globalAlpha=.92;const V=W.cut?[.5]:q.b.length>7?[.24,.5,.76]:[.2,.42,.64,.84],vc=W.rim?c3:tone(c2,1.3);
 for(const v of V)line(x,Array.from({length:9},(_,i)=>{const t=i/8*(W.rim?.86:.95);return mid(q,t,lerp(.5,v,smooth(0,.35,t)))}),vc,W.rim?6:4.4);
 if(W.beat[0]>5)for(let i=2;i<15;i++)for(let j=0;j<V.length+1;j++){const a=[.0,...V,1][j],b=[.0,...V,1][j+1],t=i/15+(j%2)*.03;line(x,[mid(q,t,a),mid(q,t+.012,b)],vc,2.4)}
 if(W.cut){for(const[t,a,b]of[[.34,.5,.02],[.50,.5,.98],[.70,.5,.04]])line(x,[mid(q,t,a),mid(q,t+.13,b)],vc,3.4);x.globalAlpha=.75;poly(x,[mid(q,.30,.06),mid(q,.62,.10),mid(q,.52,.40),mid(q,.36,.36)],'#ffffff')}
 // eyes and dots of a butterfly
 const dot=(p,r,col,a=.95)=>{x.globalAlpha=a;poly(x,Array.from({length:8},(_,i)=>{const g=(i+.5)/8*Math.PI*2;return[p[0]+Math.cos(g)*r,p[1]+Math.sin(g)*r]}),col)};
 if(W.spots==1){const e=mid(q,low?.62:.74,low?.56:.42),r=low?30:32;dot(e,r,c3,.9);dot(e,r*.72,c2);dot(e,r*.42,tone(c3,.7));dot([e[0]-r*.12,e[1]+r*.14],r*.14,'#ffffff');for(const t of[.60,.74,.88])dot(mid(q,Math.min(.95,t),.87),low?8:9,c2)}
 if(W.spots==2)for(let i=0;i<8;i++){const t=.34+i*.082;dot(mid(q,t*.96,.945-.01*(i%2)),7,'#ffffff');if(i>1)dot(mid(q,t*.97,.055),6,'#ffffff')}
 // the edge: a line of ink with light inside it
 x.globalAlpha=.8;line(x,out,c2,W.rim?0.01:20,1);x.globalAlpha=1;line(x,out,c3,W.rim?12:11,1);x.restore()}
// where the wings leave the back, behind whatever is worn on it
export function faeWings(X){const{s,B,strip,flat,put,parts}=X,W=faeOf(s);if(!W)return;const R=s.race,kid=/^(nino|adolescente)/.test(s.body.build),K=1.08*R.wingSize*(kid?.80:1)*(B.fem?.97:1),J=B.joints,Y0=398,C=[R.faeColor,R.faeColor2,R.faeColor3];
 let z0=-70;for(const p of parts)if(!/Capa|Cabello|Arma|Escudo|Cabeza|Cola|carcaj|mochila/.test(p.name))for(const q of p.px)if(q[1]>Y0-30&&q[1]<Y0+46&&Math.abs(q[0])<46)z0=Math.min(z0,q[2]-1);z0+=5;
 flat('hada_nervio',C[2],.3);flat('hada_raiz',C[1],.3);
 const all=[...W.up.map((q,i)=>['alta'+i,q,0]),...W.low.map((q,i)=>['baja'+i,q,1])];
 for(const[n,q,low]of all){const P=[...q.f,...q.b],m=12,a=Math.min(...P.map(p=>p[0]))-m,b=Math.max(...P.map(p=>p[0]))+m,c=Math.min(...P.map(p=>p[1]))-m,d=Math.max(...P.map(p=>p[1]))+m;q.box=[a,c,b-a,d-c];strip('hada_'+n,x=>{x.save();x.scale(1/(b-a),-1/(d-c));x.translate(-a,-d);membrane(x,q,W,C,low);x.restore()},Math.max(2,(b-a)/88),Math.max(2,(d-c)/88))}
 both((m,Q)=>{const g=new Shape('Ala de hada '+Q,{layer:13,mat:'luz'}),k=new Shape('Ala nervios '+Q,{layer:14,mat:'tela'}),root=low=>[m*13,Y0+(low?26:0),z0],put3=(p,low,z)=>{const r=root(low);return[r[0]+m*p[0]*K,r[1]-p[1]*K,r[2]-z*K]};
  for(const[n,q,low]of all){const b=low?'FaeLow':'FaeUp',i0=+n.at(-1),N=Math.max(8,(q.f.length-1)*2),M=3,far=Math.max(...q.f.map(p=>Math.hypot(...p))),z=(p,t,v)=>5*i0+(low?3:0)+16*smooth(0,1,t)-13*Math.sin(Math.PI*v)*Math.min(1,t*2),w=p=>{const u=smooth(.34,.86,Math.hypot(...p)/far)*.9;return u<.02?{[b+Q]:1}:{[b+Q]:1-u,[b+'Tip'+Q]:u}},
    id=Array.from({length:N+1},(_,i)=>Array.from({length:M+1},(_,j)=>{const t=i/N,p=mid(q,t,j/M);return g.add(put3(p,low,z(p,t,j/M)),w(p))})),uv=(i,j)=>{const p=mid(q,i/N,j/M),o=q.box;return[(p[0]-o[0])/o[2],1-(p[1]-o[1])/o[3]]};
   for(let i=0;i<N;i++)for(let j=0;j<M;j++){let f=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]];if(m<0)f.reverse();g.F.push({f:f.map(([a,c])=>id[a][c]),uv:f.map(([a,c])=>uv(a,c)),chart:'hada_'+n,tag:{glow:1}})}
   // the front vein has body, so the wing does not vanish when it is seen edge on
   const T=[0,.2,.4,.6,.8].map(t=>t*(W.cut?1.15:1));k.blade(T.map((t,i)=>{const p=at(q.f,t);return{p:put3(p,low,z(p,t,0)),w:lerp(6.5,1.6,i/4)*Math.sqrt(K),t:lerp(6.5,1.6,i/4)*Math.sqrt(K)}}),(_,i)=>w(at(q.f,T[i])),'hada_nervio',{side:[0,0,1]})}
  for(const low of[0,1]){const b=low?'FaeLow':'FaeUp',q=(low?W.low:W.up)[0];J[b+Q]=root(low);J[b+'Tip'+Q]=put3(mid(q,.55,.5),low,8)}
  const r=root(0);k.blade([[-14,3],[0,8],[20,8],[38,3]].map(([y,w])=>({p:[r[0],r[1]+y,r[2]+2],w,t:w*.9})),'Chest','hada_raiz',{sides:6,side:[1,0,0]});k.inkW=k.P.map(()=>.45);put(g);put(k)});
 B.wing={fae:1,beat:W.beat,mood:R.wings,energy:R.tailEnergy,face:s.face.expression}}

// ---- how they move. open: turn of the wings towards the back (0 = flat like a cross, 1.4 = shut one against the other) · rise: turn upwards
const{sin,cos,PI,min,max,exp}=Math,TAU=2*PI,POSE={plegadas:[1.22,.10,1.12,-.10],reposo:[.66,.04,.58,-.06],entreabiertas:[.44,.06,.38,-.04],abiertas:[.12,.05,.10,0],alzadas:[.50,.40,.44,.16],caidas:[.98,-.52,.86,-.30]};
const FACE={triste:'caidas',pena:'caidas',miedo:'plegadas',sorpresa:'alzadas',enojo:'alzadas'};
const DOES={Caminar:['reposo',.10],Correr:['entreabiertas',.45],Festejar:['abiertas',.8],Victoria:['abiertas',.12],Saludar:['entreabiertas',.25],Bailar:['entreabiertas',.5],'En guardia':['entreabiertas',.12],Ataque:['entreabiertas',.3],'Ataque especial':['abiertas',.4],Combo:['entreabiertas',.35],'Posar con el arma':['abiertas',.08]};
const bell=(t,a,b,e=.08)=>smooth(a,a+e,t)*(1-smooth(b-e,b,t));
// [upper turn, upper rise, lower turn, lower rise, bend of the upper tip, bend of the lower tip]
export function faePose(w,clip,t,dur){const[rate,wide]=w.beat,force=w.mood!='auto'&&w.mood,n=max(1,Math.round(rate*dur)),slow=max(1,Math.round(dur*.35)),fly=/^(Volar|Flotar)$/.test(clip),e=fly?1:clamp(w.energy,0,1.6);
 let[p,amp]=fly?['entreabiertas',1]:DOES[clip]||[FACE[w.face]||'reposo',.10];if(!fly&&clip=='Saltar'&&!force)amp=bell(t,.12,.9,.14);
 // at ease they rest, and now and then give a short flutter
 const ease=!fly&&!DOES[clip]&&clip!='Saltar'&&dur>1.8,burst=ease?bell(t,.52,.80,.09)*.42:0;
 if(force&&!fly){if(force=='aleteo'){p='entreabiertas';amp=1}else{p=force;amp=min(amp,.10)}}
 const o=POSE[p],a=max(amp>.2?amp:0,burst)*e,br=.07*e*(1-min(1,a*2)),q=TAU*n*t,h=TAU*slow*t,k=wide*a,room=max(0,k-o[0]);
 return[o[0]+room+k*sin(q)+br*sin(h),o[1]+k*.16*cos(q),o[2]+room*.8+k*.86*sin(q-(rate>5?PI*.8:.5))+br*sin(h-.5),o[3]+k*.12*cos(q-.5),k*.42*sin(q-1.25)+br*.5*sin(h-.9),k*.40*sin(q-1.7)+br*.5*sin(h-1.3)]}
export function poseFae(ch,fr,clip,dur,{qm,qi,rot,sub,add}){const J=ch.joints,w=ch.wing,F=fr.length;if(!J.FaeUpL)return;
 const Y=a=>[0,sin(a/2),0,cos(a/2)],Z=a=>[0,0,sin(a/2),cos(a/2)],pts={};
 for(const p of ch.parts)if(/^Ala de hada/.test(p.name))p.P.forEach((v,i)=>{const s=p.name.at(-1),k='FaeLow'+s;if(p.W[i][k]!=null)(pts[s]??=[]).push(sub(v,J[k]))});
 for(const s of'LR'){const m=s=='L'?1:-1,set=(f,b,q)=>{const up=FAEUP[b];f.Q[b]=q;f.G[b]=qm(f.G[up],q);f.X[b]=add(f.X[up],rot(f.G[up],sub(J[b],J[up])))};
  // near the floor (a crouch, a fall) the lower wing turns up as much as it needs, little by little
  const need=fr.map((f,i)=>{const p=faePose(w,clip,i/F,dur),b='FaeLow'+s,x=add(f.X.Chest,rot(f.G.Chest,sub(J[b],J.Chest)));let d=0;for(;d<2.4;d+=.12){const G=qm(f.G.Chest,qm(Y(m*p[2]),Z(m*(p[3]+d))));if(Math.min(...pts[s].map(v=>rot(G,v)[1]))+x[1]>.03)break}return d}),r=Math.max(2,Math.round(F*.12)),lift=need.map((_,i)=>{let a=0,c=0;for(let e=-r;e<=r;e++){let q=0;for(let u=-r;u<=r;u++)q=Math.max(q,need[(i+e+u+F*4)%F]);const g=r+1-Math.abs(e);a+=g*q;c+=g}return a/c});
  fr.forEach((f,i)=>{const p=faePose(w,clip,i/F,dur),l=lift[i];set(f,'FaeUp'+s,qm(Y(m*p[0]),Z(m*(p[1]+l*.35))));set(f,'FaeUpTip'+s,Y(m*p[4]));set(f,'FaeLow'+s,qm(Y(m*p[2]),Z(m*(p[3]+l))));set(f,'FaeLowTip'+s,Y(m*p[5]))})}}
