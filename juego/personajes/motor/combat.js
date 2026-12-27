// combat.js — how each family of weapons is carried, held ready and used. Written for the right hand, facing +z, and mirrored for the left.
// at = main hand, in arm lengths from the middle of the shoulders (x + = character's left, y up, z forward); d = where the weapon points; e = where its edge looks.
// b = body: [hip turn, chest turn, lean, crouch, front foot step]
const {sin,cos,PI,max,min,abs,hypot}=Math,TAU=2*PI;
const nrm=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)},lerp=(a,b,t)=>a+(b-a)*t,sat=v=>min(1,max(0,v)),ss=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
const same=o=>new Proxy(o,{get:(t,k)=>typeof t[k]=='string'?t[t[k]]:t[k]});
// ---- at rest and walking: arm pose of the armed hand, direction, edge
export const CARRY=same({
 una:{up:[.42,-1,-.02],fore:[.24,-1,.34],d:[.34,-.66,.72],e:[0,-1,-.2],run:[.36,-.42,-.86]},daga:'una',estoque:'una',sombrilla:{up:[.42,-1,.16],fore:[.16,.30,1],d:[.10,1,-.08],run:[.06,1,.24]},/* a cup stays upright */taza:{up:[.36,-1,.10],fore:[.02,-.02,1],d:[0,1,.02],run:[0,1,.10]},
 dos:{up:[.46,-1,.30],fore:[.10,.62,.74],d:[.22,.60,-.78],e:[0,.8,.6],run:[.22,.66,-.72]},
 asta:{up:[.58,-1,.02],fore:[.42,-.42,1],d:[0,1,.03],run:[.10,.42,1]},corte:'asta',baston:'asta',baculo:'asta',lanzar:'asta',cerbatana:'asta',
 arco:{up:[.52,-1,-.04],fore:[.36,-.82,.50],d:[.30,.36,.88],e:[0,-.9,.42],run:[.16,.42,.9]},
 ballesta:{up:[.50,-1,-.05],fore:[.18,-.62,.78],d:[-.12,-.42,.90],e:[-1,0,0],run:[-.1,-.35,.93]},fusil:{up:[.44,-1,.10],fore:[.10,-.20,1],d:[.16,.92,-.36],e:[-1,0,0],run:[.16,.94,-.3]},
 pistola:{up:[.40,-1,.02],fore:[.20,-1,.42],d:[.08,-.86,.50],e:[-1,0,0],run:[.05,-.5,.86]},dardo:{up:[.40,-1,.02],fore:[.18,-.8,.6],d:[.10,.1,1],run:[.1,.1,1]},
 mangual:{up:[.44,-1,.10],fore:[.20,.05,1],d:[.18,.72,.67],run:[.1,.9,.42]},latigo:{up:[.46,-1,.04],fore:[.26,-.7,.72],d:[.16,-.30,.94],run:[.2,-.2,.96]},
 honda:{up:[.44,-1,.10],fore:[.24,-.1,1],d:[.05,-1,.12],run:[.05,-1,-.1]},red:{up:[.50,-1,.12],fore:[.30,.12,1],d:[.05,-1,.10],run:[.05,-1,-.2]}});
// ---- ready stance
export const GUARD=same({
 una:{at:[-.42,-.46,.62],d:[.16,.80,.58],e:[.1,-.5,.8],b:[-.42,.05,.12,0,0]},sombrilla:'una',taza:{at:[-.40,-.46,.58],d:[0,1,.04],e:[.1,0,1],b:[-.42,.05,.12,0,0]},
 dos:{at:[-.12,-.50,.76],d:[.08,.86,.50],e:[0,-.5,.86],b:[-.36,.10,.12,.01,0],two:1},
 daga:{at:[-.22,-.44,.72],d:[.30,.46,.84],e:[0,-.8,.5],b:[-.42,.10,.26,.02,0]},
 estoque:{at:[-.30,-.32,.86],d:[.12,.20,.97],e:[-.2,-1,.2],b:[.62,.10,.02,.01,0],lead:1},
 asta:{at:[-.44,-.62,-.06],d:[.30,.16,.94],e:[0,-1,0],sym:1,b:[-.60,-.05,.12,.02,0],two:1},corte:{at:[-.42,-.66,.02],d:[.26,.50,.82],e:[.1,-.8,.5],b:[-.52,-.05,.12,.02,0],two:1},
 baston:{at:[-.34,-.24,.60],d:[-.50,.84,.22],e:[0,0,1],sym:1,b:[-.30,0,.10,.02,0],two:1},baculo:{at:[-.44,-.38,.56],d:[-.06,.97,.22],e:[0,0,1],sym:1,b:[-.30,.10,.08,0,0],cast:1},
 arco:{at:[-.16,.02,1],d:[-.10,1,.02],e:[0,0,1],b:[1.02,.26,0,0,0],lead:1,two:1,draw:1},
 ballesta:{at:[-.34,-.15,.36],d:[.05,.0,1],e:[-1,0,0],b:[-.55,-.08,.06,.01,0],two:1,aim:1},fusil:'ballesta',pistola:{at:[-.16,-.02,.96],d:[.02,.03,1],e:[-1,0,0],b:[.30,.18,0,0,0],lead:1},
 lanzar:{at:[-.62,.36,-.22],d:[.10,.14,1],e:[0,-1,0],sym:1,b:[-.66,-.10,-.06,.01,0],point:1},dardo:{at:[-.44,.36,.18],d:[.04,.08,1],e:[0,-1,0],sym:1,b:[-.5,-.05,0,0,0],point:1},
 mangual:{at:[-.46,-.12,.50],d:[-.10,.92,.36],e:[0,-.3,.9],b:[-.42,0,.10,.01,0]},latigo:{at:[-.62,-.12,.44],d:[-.20,.62,.76],e:[0,-.7,.7],b:[-.42,0,.08,.01,0]},honda:{at:[-.50,.0,.42],d:[0,-1,.1],e:[0,.1,1],sym:1,b:[-.42,0,.06,.01,0]},
 red:{at:[-.44,-.10,.56],d:[-.10,-1,.12],e:[0,.1,1],sym:1,b:[-.42,0,.14,.02,0]},cerbatana:{at:[-.02,.42,.90],d:[0,.03,1],e:[0,-1,0],sym:1,b:[.10,.05,0,0,0],two:1}});
// close fighters lean into it, feet apart and knees bent
for(const k of['una','dos','daga','asta','corte','baston','mangual','latigo'])GUARD[k].b=GUARD[k].b.map((v,i)=>v+[0,0,.09,.012,.025][i]);
// ---- attacks: keys [time, at, d, e, body] between two guards. ev: when a projectile leaves (go) and is back (re)
const T=(dur,...k)=>({dur,k});
export const STRIKE=same({
 una:[T(1.3,[.24,[-.62,.42,-.02],[-.34,.72,-.60],[.2,.7,.7],[-.85,-.35,-.04,0,-.01]],[.36,[-.30,.30,.80],[-.30,.72,.62],[.5,-.4,.8],[-.20,.05,.14,.02,.05]],[.44,[.16,-.22,.86],[.50,.05,.86],[.6,-.8,0],[.30,.30,.26,.04,.07]],[.56,[.42,-.62,.44],[.80,-.52,.10],[.2,-.6,-.7],[.46,.42,.28,.05,.07]],[.70,[.30,-.62,.50],[.72,-.36,.56],[.2,-.8,0],[.30,.25,.2,.03,.05]]),
  T(1.2,[.26,[-.50,-.46,-.06],[.12,.16,.98],[0,-1,.2],[-.95,-.25,.02,.03,-.02]],[.42,[-.02,-.10,1.04],[.02,.02,1],[0,-1,0],[.35,.30,.30,.07,.12]],[.52,[-.02,-.12,1.02],[.02,.02,1],[0,-1,0],[.35,.30,.30,.07,.12]],[.74,[-.36,-.40,.50],[.10,.50,.86],[0,-.8,.5],[-.3,0,.12,.02,.02]]),
  // back-handed rising cut, from the left hip to the right shoulder
  T(1.2,[.26,[.34,-.56,.34],[.62,-.48,-.60],[-.7,.2,-.8],[.40,.40,.24,.05,.03]],[.36,[.24,-.30,.76],[.80,-.10,.58],[-.4,.7,-.5],[.15,.20,.18,.04,.05]],[.44,[-.12,.06,.90],[.10,.44,.89],[-.9,.4,0],[-.15,-.05,.12,.03,.06]],[.52,[-.62,.34,.44],[-.62,.72,.28],[-.5,-.2,-.7],[-.55,-.30,.06,.03,.07]],[.70,[-.56,.10,.44],[-.4,.72,.5],[-.3,-.3,-.7],[-.5,-.2,.08,.03,.05]])],
 sombrilla:'una',taza:'una',
 dos:[T(1.6,[.28,[-.12,.52,.22],[-.10,.55,-.84],[0,.84,.55],[-.46,-.12,-.16,0,-.01]],[.38,[-.06,.42,.66],[-.03,.98,.20],[0,-.2,.98],[-.10,.02,.05,.01,.04]],[.45,[.02,-.12,.88],[.02,.10,.99],[0,-1,.1],[.10,.10,.36,.06,.09]],[.54,[.04,-.62,.66],[.05,-.42,.90],[0,-.9,-.42],[.14,.12,.48,.09,.10]],[.66,[.04,-.62,.64],[.05,-.36,.93],[0,-.93,-.36],[.12,.1,.44,.08,.09]]),
  T(1.6,[.30,[-.50,.06,.12],[-.60,.52,-.62],[-.5,-.1,.8],[-1.0,-.55,.02,.03,0]],[.40,[-.34,-.18,.66],[-.90,.12,.40],[.4,0,.9],[-.30,-.10,.14,.05,.05]],[.47,[.02,-.22,.84],[.10,.02,1],[1,0,-.1],[.25,.20,.18,.06,.07]],[.56,[.32,-.40,.52],[.90,-.30,.32],[.2,-.4,-.9],[.60,.48,.18,.05,.07]],[.68,[.32,-.40,.48],[.90,-.18,.20],[.1,-.4,-.9],[.58,.46,.14,.03,.05]]),
  // and back: rising from the left
  T(1.6,[.30,[.28,-.52,.34],[.66,-.40,-.62],[-.6,.2,-.8],[.55,.45,.24,.05,.03]],[.40,[.16,-.34,.72],[.86,-.12,.48],[-.3,.7,-.6],[.20,.20,.20,.05,.05]],[.47,[-.10,-.02,.84],[.16,.40,.90],[-.9,.4,0],[-.10,0,.14,.04,.07]],[.56,[-.40,.28,.40],[-.66,.70,.10],[-.5,-.3,-.8],[-.55,-.35,.04,.03,.07]],[.68,[-.38,.14,.42],[-.5,.8,.2],[-.4,-.2,-.8],[-.5,-.3,.06,.03,.05]])],
 daga:[T(.95,[.24,[-.40,-.40,.18],[.16,.20,.96],[0,-1,.2],[-.85,-.2,.14,.03,-.01]],[.40,[.02,-.14,1.02],[.05,.06,1],[0,-1,0],[.38,.32,.30,.06,.10]],[.50,[.02,-.16,1],[.05,.05,1],[0,-1,0],[.38,.32,.30,.06,.10]]),
  T(1.1,[.26,[.26,.06,.40],[-.30,.50,-.50],[-.6,0,.7],[.36,.35,.14,.03,.0]],[.40,[-.02,-.02,.88],[.10,.24,.96],[-1,0,.2],[-.1,.0,.2,.04,.06]],[.50,[-.60,-.14,.62],[-.80,.10,.56],[-.6,0,-.8],[-.62,-.3,.2,.04,.06]],[.66,[-.56,-.24,.56],[-.60,.20,.74],[-.6,-.4,-.4],[-.55,-.2,.2,.03,.03]])],
 estoque:[T(1.2,[.26,[-.36,-.34,.54],[.10,.16,.98],[-.2,-1,.2],[.72,.0,-.06,.02,-.02]],[.42,[-.14,.02,1.06],[.03,-.02,1],[-.2,-1,0],[1.0,.25,.20,.11,.20]],[.54,[-.14,.02,1.05],[.03,-.03,1],[-.2,-1,0],[1.0,.25,.20,.11,.20]],[.74,[-.28,-.24,.84],[.10,.16,.98],[-.2,-1,.2],[.7,.1,.04,.03,.04]]),
  T(1.2,[.26,[-.52,.22,.40],[-.40,.84,.10],[.3,.1,.9],[.40,-.2,-.04,.01,0]],[.42,[-.02,-.02,.98],[.16,.22,.96],[.7,-.7,0],[.85,.3,.12,.05,.09]],[.54,[.24,-.34,.76],[.60,-.10,.78],[.6,-.6,-.5],[.95,.4,.14,.05,.09]])],
 asta:[T(1.2,[.26,[-.52,-.56,-.42],[.24,.12,.96],[0,-1,0],[-.95,-.25,-.02,.03,-.03]],[.42,[-.16,-.34,.66],[.08,.10,1],[0,-1,0],[.05,.15,.30,.08,.13]],[.54,[-.16,-.36,.64],[.08,.10,1],[0,-1,0],[.05,.15,.30,.08,.13]],[.76,[-.42,-.60,.0],[.26,.16,.95],[0,-1,0],[-.5,-.05,.12,.03,.02]]),
  T(1.7,[.28,[-.36,.06,.16],[.06,.92,-.36],[0,.3,.9],[-.60,-.15,-.10,0,-.01]],[.42,[-.24,-.20,.44],[.06,.52,.85],[0,-.8,.5],[-.25,0,.20,.03,.06]],[.52,[-.22,-.48,.34],[.10,-.10,.99],[0,-1,-.1],[-.10,.05,.38,.08,.10]],[.66,[-.24,-.50,.32],[.12,-.05,.99],[0,-1,0],[-.14,.05,.34,.07,.09]])],
 corte:[T(1.7,[.28,[-.46,.10,.02],[-.36,.78,-.50],[.3,.6,.8],[-.90,-.40,-.08,.01,-.01]],[.40,[-.40,-.02,.44],[-.34,.72,.62],[.5,-.5,.8],[-.35,-.05,.14,.03,.05]],[.48,[-.18,-.30,.58],[.34,.16,.93],[.7,-.7,0],[.10,.15,.30,.07,.09]],[.58,[-.02,-.50,.40],[.86,-.26,.44],[.4,-.6,-.7],[.36,.30,.30,.08,.10]],[.70,[-.04,-.50,.38],[.80,-.10,.58],[.4,-.7,-.5],[.28,.2,.26,.06,.08]]),'x',
  T(1.7,[.28,[.06,-.52,.16],[.70,-.24,-.66],[-.6,.2,-.7],[.50,.35,.20,.05,.02]],[.40,[.0,-.44,.44],[.90,.02,.40],[-.3,.6,-.8],[.20,.15,.20,.05,.05]],[.48,[-.24,-.26,.52],[.16,.34,.92],[-.9,.4,0],[-.15,-.05,.16,.05,.07]],[.58,[-.44,-.04,.24],[-.76,.60,.20],[-.4,-.3,-.8],[-.6,-.35,.08,.04,.08]],[.7,[-.44,-.1,.26],[-.6,.7,.3],[-.4,-.3,-.8],[-.55,-.3,.08,.03,.06]])],
 baston:[T(1.2,[.24,[-.42,.16,.20],[-.30,.72,-.62],[0,.3,1],[-.70,-.25,-.02,.01,0]],[.40,[-.22,.08,.86],[.58,.58,.58],[0,-.8,.5],[.10,.15,.20,.04,.07]],[.52,[-.12,-.20,.84],[.84,.06,.54],[0,-1,0],[.30,.25,.24,.05,.08]]),
  T(1.3,[.26,[-.20,.02,.56],[-.60,.78,-.10],[0,.2,1],[.10,.05,.04,.02,0]],[.42,[-.48,.10,.28],[.16,.90,-.42],[0,.3,.9],[-.55,-.20,.10,.03,.05]],[.52,[-.50,.06,.20],[.20,.80,-.58],[0,.4,.9],[-.62,-.25,.16,.05,.08]],[.68,[-.40,-.10,.46],[-.30,.92,-.08],[0,.1,1],[-.40,-.05,.1,.03,.03]])],
 baculo:[T(1.8,[.30,[-.34,.42,.44],[-.06,.99,-.10],[0,0,1],[-.35,-.05,-.12,-.01,0]],[.44,[-.34,.44,.46],[-.04,.99,-.08],[0,0,1],[-.30,0,-.14,-.01,0]],[.54,[-.30,-.20,.72],[-.02,.80,.60],[0,-.6,.8],[-.10,.15,.22,.04,.07]],[.70,[-.32,-.22,.70],[-.02,.84,.54],[0,-.6,.8],[-.12,.12,.2,.03,.06]]),
  T(1.3,[.26,[-.52,.28,.06],[-.20,.80,-.56],[0,.5,.8],[-.75,-.25,-.06,0,0]],[.42,[-.24,.04,.80],[.10,.40,.91],[0,-.9,.4],[.10,.15,.24,.05,.08]],[.54,[-.14,-.24,.74],[.24,-.10,.96],[0,-1,-.1],[.20,.2,.30,.06,.09]])],
 mangual:[T(1.4,[.22,[-.56,.40,.04],[-.24,.86,-.44],[.2,.4,.9],[-.80,-.30,-.04,0,-.01]],[.36,[-.40,.52,.40],[-.10,.92,.36],[.2,-.3,.9],[-.30,0,.05,.01,.04]],[.46,[.04,-.02,.92],[.30,.10,.94],[.5,-.8,0],[.22,.25,.26,.05,.08]],[.60,[.26,-.44,.66],[.62,-.16,.76],[.4,-.8,-.3],[.34,.32,.28,.05,.08]]),
  T(1.5,[.26,[-.62,.16,.10],[-.80,.46,-.38],[-.4,0,.9],[-.95,-.45,.02,.02,0]],[.40,[-.42,.10,.66],[-.72,.40,.56],[.5,0,.8],[-.25,-.05,.12,.04,.05]],[.50,[.10,.0,.90],[.36,.24,.90],[.9,0,-.3],[.30,.25,.16,.05,.07]],[.62,[.40,-.08,.54],[.86,.24,.44],[.3,0,-.9],[.52,.4,.12,.04,.06]])],
 latigo:[T(1.5,[.26,[-.58,.56,-.06],[-.12,.72,-.68],[0,.6,.7],[-.80,-.28,-.10,0,-.01]],[.40,[-.36,.56,.50],[-.06,.90,.42],[0,-.4,.9],[-.20,.05,.08,.01,.05]],[.50,[-.12,.12,1],[.02,.16,.98],[0,-1,0],[.18,.22,.24,.05,.09]],[.62,[-.14,.0,.98],[.03,.02,1],[0,-1,0],[.16,.2,.22,.04,.09]]),
  T(1.6,[.26,[-.66,.20,.0],[-.86,.40,-.30],[0,0,1],[-.95,-.40,.0,.01,0]],[.42,[-.34,.12,.82],[-.40,.20,.90],[1,0,.3],[-.10,.10,.12,.03,.05]],[.54,[.24,.02,.84],[.60,.06,.80],[1,0,-.4],[.42,.35,.14,.04,.06]],[.68,[.24,-.10,.78],[.50,-.05,.86],[1,0,-.4],[.36,.3,.12,.03,.05]])]});
// special blows shared between families
export const special=k=>k=='corte'?STRIKE.asta[0]:STRIKE[k]?.[1];
const blow=(k,i)=>i==1?special(k):STRIKE[k][i]||STRIKE[k][0];
// ---- fists and kicks, when nothing is held
const pt=(t,K)=>{let i=0;while(i<K.length-2&&K[i+1][0]<=t)i++;const n=K.length,g=j=>K[max(0,min(n-1,j))],[t0]=K[i],[t1]=K[i+1],u=(t-t0)/(t1-t0),h=t1-t0,m=j=>{const a=g(j-1),b=g(j+1),w=b[0]-a[0]||1;return j<=0||j>=n-1?K[0][1].map(()=>0):a[1].map((v,q)=>(b[1][q]-v)/w)},a=K[i][1],b=K[i+1][1],ma=m(i),mb=m(i+1),u2=u*u,u3=u2*u;
 return a.map((v,q)=>{const s=(b[q]-v)/h;let p=ma[q],r=mb[q];if(p*s<=0)p=0;else if(abs(p)>3*abs(s))p=3*s;if(r*s<=0)r=0;else if(abs(r)>3*abs(s))r=3*s;/* monotone: no overshoot */return(2*u3-3*u2+1)*v+(u3-2*u2+u)*h*p+(3*u2-2*u3)*b[q]+(u3-u2)*h*r})};
// orientation of the weapon as a turn (tip on +y, edge on +x), so blows travel along arcs and the blade never flips over
const turn=(d,e)=>{const p=d[0]*e[0]+d[1]*e[1]+d[2]*e[2],x=nrm(e.map((v,i)=>v-d[i]*p)),z=[x[1]*d[2]-x[2]*d[1],x[2]*d[0]-x[0]*d[2],x[0]*d[1]-x[1]*d[0]],m=[x[0],d[0],z[0],x[1],d[1],z[1],x[2],d[2],z[2]],t=m[0]+m[4]+m[8];let q;if(t>0){const s=.5/Math.sqrt(t+1);q=[(m[7]-m[5])*s,(m[2]-m[6])*s,(m[3]-m[1])*s,.25/s]}else if(m[0]>m[4]&&m[0]>m[8]){const s=2*Math.sqrt(1+m[0]-m[4]-m[8]);q=[.25*s,(m[1]+m[3])/s,(m[2]+m[6])/s,(m[7]-m[5])/s]}else if(m[4]>m[8]){const s=2*Math.sqrt(1+m[4]-m[0]-m[8]);q=[(m[1]+m[3])/s,.25*s,(m[5]+m[7])/s,(m[2]-m[6])/s]}else{const s=2*Math.sqrt(1+m[8]-m[0]-m[4]);q=[(m[2]+m[6])/s,(m[5]+m[7])/s,.25*s,(m[3]-m[1])/s]}return q};
const seen=new WeakMap();
const track=(t,K)=>{let k=seen.get(K);if(!k){let o=null;k=K.map(([s,v])=>{let q=turn(v.slice(3,6),v.slice(6,9));if(o&&q.reduce((a,b,i)=>a+b*o[i],0)<0)q=q.map(b=>-b);o=q;return[s,[...v.slice(0,3),...q,...v.slice(9)]]});seen.set(K,k)}const v=pt(t,k),[x,y,z,w]=nrm(v.slice(3,7));return[...v.slice(0,3),2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),...v.slice(7)]};
const flat=(q,G)=>[...(q.at||G.at),...nrm(q.d||G.d),...nrm(q.e||G.e||[0,-.5,.86]),...(q.b||G.b)];
// body around the weapon: turn, lean, crouch and the step of the front foot
export function stand(b,o={}){const[yaw,tw,lean,cr,st]=b,lead=o.lead,F=lead?'R':'L',K=lead?'L':'R',lift=o.lift||0;
 return{hips:{p:[0,-.048-cr,st*.45+(lead?.01:-.006)],r:[.05+lean*.35,yaw,0]},spine:[lean*.3,tw*.4,0],chest:[lean*.35,tw*.6,0],lift:.03,neck:[-lean*.3,-(yaw+tw)*.35,0],head:[-.02-lean*.55,-(yaw+tw)*.6+(o.look||0),0],
  foot:{[F]:{x:.020,yaw:lead?.05:.10,z:.100+st,y:lift},[K]:{x:.040,yaw:lead?1.0:.72,z:-.100-max(0,st)*.45,pitch:-.18-sat(st*4)*.34,toe:1}}}}
const FREE_ARM={up:[.42,-.72,.75],fore:[-.12,.72,.85]};
const guardArm=(G,q)=>G.cast?{up:[.50,-.35,.85],fore:[.20,.45+.05*q,1]}:G.point?{up:[.22,-.02+.02*q,1],fore:[.05,.10,1]}:G.lead?{up:[.70,-.55,-.62],fore:[.35,.75,-.35]}:{up:FREE_ARM.up,fore:[-.12,.72+.05*q,.85]};
const wield=(v,G,x={})=>({at:v.slice(0,3),d:v.slice(3,6),e:v.slice(6,9),two:G.two,edge:!!G.e&&!G.sym,...x});
const at0=(G,t)=>{const v=flat({},G),b=sin(t*TAU);v[1]+=.012*b;v[4]+=.012*sin(t*TAU-.8);return v};
export function guard(k,t){const G=GUARD[k];if(!G)return null;const b=sin(t*TAU),q=sin(t*TAU-.8),v=at0(G,t),p=stand(G.b,G);p.hips.p[1]+=.006*b;p.arm={L:guardArm(G,q),R:{}};p.wield=wield(v,G,{pull:G.draw?.97+.03*b:0,show:G.draw||k=='cerbatana'?1:undefined});return p}
// Blows are staged like drawn animation: the wind-up is held, the blow itself takes about a tenth of a second, and the last pose is held before going back.
// SNAP = seconds of the blow. Chains, lashes and staffs that call magic keep the timing of their table
const SNAP={daga:.10,estoque:.13,una:.115,sombrilla:.115,taza:.115,asta:.12,baston:.12,baculo:.13,dos:.135,corte:.145},HEAVY={dos:1.12,corte:1.15,asta:1.05};
const bold=(b,i)=>i?[b[0]*1.1,b[1]*1.1,b[2]*1.3+.02,b[3]*1.25+.014,b[4]*1.8]:[b[0]*1.05,b[1]*1.1,b[2]+.02,b[3]+.022,b[4]-.015];
const PLAN={};
// a chain of blows of one family, in seconds: keys of the swing and when each one lands
function plan(k,list,blunt){const id=k+list+(blunt?'b':'');if(PLAN[id])return PLAN[id];const G=GUARD[k],g=flat({},G),h=HEAVY[k]||1,K=[[0,g],[.06,g]],hits=[];let t=.06;
 list.forEach((i,n)=>{const S=blow(k,i);let L=S.k;const raw=!SNAP[k]||k=='baculo'&&i==0;/* maces and hammers stop where they hit */if((blunt&&k=='una'||k=='sombrilla')&&i==0)L=[L[0],L[1],[.44,[.06,-.26,.90],[.22,-.12,.97],[.5,-.8,0],[.24,.26,.28,.05,.07]],[.60,[.06,-.34,.84],[.24,-.06,.97],[.5,-.8,0],[.2,.2,.24,.04,.06]]];if(raw){const t0=n?t-.10:0;for(const[q,at,d,e,b]of L)K.push([t0+q*S.dur,flat({at,d,e,b},G)]);const a=/mangual/.test(k)?[L[0][0]+.05,L[2][0]+.05]:[L[1][0]-.02,L[2][0]];hits.push({t0:t0+a[0]*S.dur,t1:t0+a[1]*S.dur,k,i});t=t0+L.at(-1)[0]*S.dur+.12;return}
  const E=L.length==3?2:L.length-2,q=j=>{const[,at,d,e,b]=L[j];return flat({at,d,e,b:bold(b,j)},G)},w=q(0),z=q(E),f=q(L.length-1),t0=t+(n?.26:.24)*h,t1=t0+(n?.07:.15)*h,t2=t1+SNAP[k];
  K.push([t0,w],[t1,w.map((v,a)=>v+(a<3?0:a>8?(v-g[a])*.06:0))]);for(let j=1;j<=E;j++)K.push([t1+(L[j][0]-L[0][0])/(L[E][0]-L[0][0])*(t2-t1),q(j)]);
  t=t2+(n<list.length-1?.15:.27)*h;K.push([t,z.map((v,a)=>lerp(v,f[a],.22))]);hits.push({t0:t1,t1:t2,k,i})});
 const dur=t+.40*h+.05;K.push([dur-.05,g],[dur,g]);return PLAN[id]={dur,hits,K:K.map(([q,v])=>[q/dur,v])}}
function swing(k,list,t,blunt){const G=GUARD[k],P=plan(k,list,blunt),K=P.K,v=track(t,K),e=.02/P.dur,dv=abs(track(min(1,t+e),K)[13]-track(max(0,t-e),K)[13]),p=stand(v.slice(9),{...G,lift:min(.030,dv*.6)});p.arm={L:guardArm(G,sin(t*TAU)),R:{}};
 let l=0;if(k=='latigo')for(const i of P.hits){const d=STRIKE[k][i.i].dur;l=max(l,ss(i.t0-.14*d,i.t0,t*P.dur)*(1-ss(i.t1+.10*d,i.t1+.22*d,t*P.dur)))}p.wield=wield(v,G,{lash:l});return p}
const CHAIN={una:[0,2,1],sombrilla:[0,1,0],taza:[0,2,1],dos:[1,2,0],daga:[1,0,0],estoque:[0,1,0],asta:[0,0,1],corte:[0,2,1],baston:[0,1,0],baculo:[1,1],mangual:[0,1],latigo:[0,1]};
const SHOOT={arco:[2.2,2.2],ballesta:[1.9,1.9],fusil:[2,2],pistola:[1.4,1.4],cerbatana:[1.8,1.8]},HURL={lanzar:1.5,dardo:1.2,red:1.6,honda:1.9,una:1.4,daga:1.3};
export const throws=(g)=>/^(lanzar|dardo|red|honda)$/.test(g.kind)||/^(hacha_mano|martillo_ligero|daga)$/.test(g.type);
// n = 0 attack, 1 special attack, 2 chain
export function duration(g,n,c){if(!g?.side)return n==1&&!c?.gaunt?1.4:brawl(n).dur;const k=g.kind;if(n==2)return CHAIN[k]?plan(k,CHAIN[k],g.blunt).dur:duration(g,0)+duration(g,1);if(SHOOT[k])return SHOOT[k][n];if(HURL[k]&&(n?throws(g):!STRIKE[k]))return HURL[k];return plan(k,[n],g.blunt).dur}
// when and how each blow of a clip lands, in seconds: what the effects follow
export function hits(g,n,c){if(!g?.side)return n==1&&!c?.gaunt?[{t0:.29,t1:.64,fist:'FootR',type:'gancho'}]:brawl(n).hits;const k=g.kind;if(n==2){if(CHAIN[k])return plan(k,CHAIN[k],g.blunt).hits;const d=duration(g,0);return[...hits(g,0),...hits(g,1).map(h=>({...h,t0:h.t0+d,t1:h.t1+d}))]}
 const d=duration(g,n);if(SHOOT[k]){const q=(k=='arco'?.30:.26)*d;return[{t0:q-.03,t1:q+.02,k,shot:1}]}if(HURL[k]&&(n&&throws(g)||!STRIKE[k])){const q=(k=='honda'?.68:.42)*d;return[{t0:q-.06,t1:q+.01,k,shot:2}]}return plan(k,[n],g.blunt).hits}
export function attack(g,t,n,c){if(!g?.side)return n==1&&!c?.gaunt?kick(t):brawl(n).f(t);const k=g.kind,G=GUARD[k];if(n==2){if(CHAIN[k])return swing(k,CHAIN[k],t,g.blunt);const a=duration(g,0),b=duration(g,1),q=a/(a+b);return t<q?attack(g,t/q,0):attack(g,(t-q)/(1-q),1)}
 if(SHOOT[k])return shoot(k,G,t,n,g);if(HURL[k]&&(n&&throws(g)||!STRIKE[k]))return hurl(k,G,t,n,g);
 const p=swing(k,[n],t,g.blunt);if(k=='baculo'&&!n){const c=ss(.1,.32,t)*(1-ss(.46,.56,t)),z=ss(.48,.56,t)*(1-ss(.72,.9,t)),A=p.arm.L;p.arm.L={up:A.up.map((v,i)=>lerp(lerp(v,[.7,.75,.35][i],c),[.12,-.02,1][i],z)),fore:A.fore.map((v,i)=>lerp(lerp(v,[.1,1,.35][i],c),[.02,.08,1][i],z))}}return p}
function shoot(k,G,t,n,g){const go=k=='arco'?.30:.26,v=at0(G,0),kick_=t>go?Math.exp(-(t-go)*18)*(k=='arco'?.25:1):0,b=[...G.b];
 if(n){const u=.55;v[4]=lerp(v[4],k=='arco'?v[4]:u,1);if(k=='arco'){v[1]+=.30;v[2]*=.90;v[4]=.86;v[5]=-.50;v[7]=.5;v[8]=.86;b[2]=-.16}else{v[1]+=.16;v[5]*=.84;b[2]=-.12}}
 const p=stand(b,G);if(n)p.head[0]-=.24;p.arm={L:guardArm(G,0),R:{}};
 if(k=='arco'){const pull=t<go?1:t<.62?0:ss(.66,.94,t),fly=t>go&&t<.44?(t-go)/.14:null;p.wield=wield(v,G,{pull,show:t<go||t>.60?1:fly!=null?1-ss(.7,1,fly):0,fly:fly!=null?fly*3.2:t>=.44&&t<.52?3.2*(1-ss(.44,.52,t)):0,
   off:t<go?0:ss(go,go+.06,t)*(1-ss(.52,.62,t)),offAt:t<.40?[-.55,.05,-.42]:[lerp(-.55,-.50,ss(.38,.46,t)),lerp(.05,.52,ss(.36,.46,t)),lerp(-.42,-.28,ss(.38,.46,t))]});p.head[1]+=0;return p}
 // crossbows and guns push back, then are lowered and loaded
 const load=ss(.34,.56,t)*(1-ss(.74,.96,t)),gun=k=='fusil'||k=='pistola';v[2]-=.10*kick_;v[4]+=.22*kick_*(gun?1.4:.8);v[1]-=.24*load;v[4]+=(k=='cerbatana'?-.1:.42)*load;if(k=='cerbatana')v[2]+=.04*load;p.head[0]+=.20*load;
 const fly=t>go&&t<go+.12?(t-go)/.12:null,s=t<go||t>.72?1:fly!=null?1-ss(.7,1,fly):0;
 p.wield=wield(v,G,{cock:t<go?0:t<.56?1:1-ss(.56,.70,t),show:s,fly:fly!=null?fly*3.4:t>go&&t<.66?3.4*(1-ss(.45,.64,t)):0,off:load*(k=='pistola'?0:1),offAt:[.12,-.30,.42]});
 if(k=='pistola'&&load)p.arm.L={up:p.arm.L.up.map((q,i)=>lerp(q,[.2,-1,.35][i],load)),fore:p.arm.L.fore.map((q,i)=>lerp(q,[-.6,.1,1][i],load))};return p}
function hurl(k,G,t,n,g){const w=n?GUARD.lanzar:G,far=k=='red'?1.3:2.6,go=.42,base=flat({},G),e=k=='red'?[.9,0,-.3]:[0,-1,.1];
 if(k=='honda'){// whirl overhead, then let the stone go
  const a=t<.62?t/.62*TAU*3:0,K=[[0,base],[.12,flat({at:[-.42,.62,.10],d:[-.6,.5,.5],b:[-.5,-.1,-.02,0,0]},G)],[.58,flat({at:[-.42,.62,.10],d:[-.6,.5,.5],b:[-.5,-.1,-.02,0,0]},G)],[.70,flat({at:[-.06,.16,.98],d:[.05,.2,1],b:[.2,.25,.22,.04,.08]},G)],[.80,flat({at:[-.06,.0,.94],d:[.05,-.2,1],b:[.2,.25,.22,.04,.08]},G)],[.96,base],[1,base]],v=track(t,K),w=ss(.06,.14,t)*(1-ss(.58,.66,t)),p=stand(v.slice(9),G);v[0]+=.07*w*cos(a);v[2]+=.07*w*sin(a);v[3]=lerp(v[3],cos(a)*.95,w);v[4]=lerp(v[4],.25,w);v[5]=lerp(v[5],sin(a)*.95,w);if(w>.01){v[6]=lerp(v[6],0,w);v[7]=lerp(v[7],1,w);v[8]=lerp(v[8],0,w)}p.arm={L:guardArm({point:1},0),R:{}};p.wield=wield(v,G,{lash:w});return p}
 const back=k=='red'?{at:[-.66,.10,-.10],d:[-.5,-.7,-.5],b:[-.95,-.4,.0,.02,-.01]}:{at:[-.62,.44,-.30],d:k=='una'||k=='daga'?[-.1,.70,-.70]:[.08,.24,.97],b:[-.95,-.3,-.16,.02,-.02]},rel={at:[-.10,.42,.92],d:k=='red'?[0,.3,.95]:k=='una'||k=='daga'?[0,.75,.66]:[.03,.08,1],b:[.18,.24,.20,.03,.10]},end={at:[.22,-.40,.70],d:rel.d,b:[.42,.36,.34,.05,.11]};
 const K=[[0,base],[.05,base],[.28,flat({...back,e},G)],[go,flat({...rel,e},G)],[.56,flat({...end,e},G)],[.72,flat({...end,b:[.1,.1,.2,.03,.05]},G)],[.94,base],[1,base]],v=track(t,K),dv=abs(track(min(1,t+.02),K)[13]-track(max(0,t-.02),K)[13]),p=stand(v.slice(9),{...G,lead:0,lift:min(.03,dv*.45)}),u=t>go&&t<.60?(t-go)/.18:null,q=ss(.10,.26,t)*(1-ss(.34,.44,t));
 p.arm={L:{up:FREE_ARM.up.map((v,i)=>lerp(v,[.24,.05,1][i],q)),fore:FREE_ARM.fore.map((v,i)=>lerp(v,[.05,.15,1][i],q))},R:{}};
 // the weapon leaves the hand, and a new one is there after the turn
 p.wield=wield(v,G,{two:0,gone:u!=null?{z:far*u,y:.10*sin(PI*u*.7)-.02*u,s:1-ss(.8,1,u),spin:(k=='una'||k=='daga'?1:0)*u}:t>=.60&&t<.80?{z:far*(1-ss(.62,.74,t)),y:0,s:0,spin:0}:t>=.80?{z:0,y:0,s:ss(.80,.86,t),spin:0}:null});return p}
// fists: arms are written in the world [outwards, up, forward] and turned back into the chest, so a punch goes where it is aimed however the body turns.
// key: [body, left upper arm, left forearm, right upper arm, right forearm]
const undo=(v,b,m)=>{const y=-(b[0]+b[1]),x=-b[2]*.9;let[a,h,z]=[v[0]*m,v[1],v[2]];[h,z]=[h*cos(x)-z*sin(x),h*sin(x)+z*cos(x)];[a,z]=[a*cos(y)+z*sin(y),z*cos(y)-a*sin(y)];return[a*m,h,z]};
const FG=[[-.55,.02,.24,.03,.0],[.34,-.86,.52],[-.10,.50,.95],[.62,-.72,-.42],[.05,-.12,1]];
const PUNCH={
 directo:{h:'L',type:'recto',w:[[-.75,-.12,.20,.035,0],[.40,-.90,.10],[-.05,.55,.9],[.62,-.66,-.50],[.05,-.05,1]],z:[[-.92,-.30,.30,.05,.06],[.10,.02,1],[-.02,.04,1],[.60,-.62,-.55],[.0,.1,1]]},
 cruzado:{h:'R',type:'recto',w:[[-.95,-.42,.14,.05,-.02],[.36,-.55,.80],[-.10,.45,.95],[.55,-.42,-.90],[.15,-.05,1]],z:[[.30,.50,.50,.105,.17],[.55,-.80,-.50],[.0,.25,1],[.06,.0,1],[-.02,.03,1]]},
 gancho:{h:'R',type:'gancho',w:[[-1.10,-.62,.10,.06,-.02],[.40,-.70,.60],[-.15,.60,.9],[.95,-.06,-.62],[.80,.0,-.40]],m:[[-.35,.0,.24,.08,.07],[.5,-.75,.2],[-.05,.5,.9],[1,.0,.35],[.50,.02,.90]],z:[[.48,.66,.36,.10,.15],[.62,-.74,-.40],[.0,.1,1],[.34,.08,1],[-.62,.04,.85]]},
 zurdo:{h:'L',type:'gancho',w:[[.34,.44,.16,.07,.04],[.95,-.10,-.50],[.80,.0,-.45],[.45,-.80,.40],[-.05,.5,.9]],m:[[-.10,.05,.24,.08,.07],[1,.0,.35],[.5,.02,.9],[.5,-.75,.2],[-.05,.5,.9]],z:[[-.85,-.50,.32,.09,.12],[.34,.05,1],[-.62,.04,.85],[.60,-.70,-.50],[.0,.05,1]]},
 ascendente:{h:'R',type:'gancho',w:[[-.70,-.36,.48,.13,.03],[.42,-.66,.62],[-.15,.55,.9],[.42,-.95,-.42],[.10,-.55,.70]],m:[[-.10,.10,.30,.08,.07],[.45,-.75,.4],[-.1,.5,.9],[.22,-.55,.80],[.0,.35,1]],z:[[.42,.42,-.10,.0,.10],[.62,-.80,-.30],[.05,-.1,1],[.12,.62,.80],[-.06,1,.22]]}};
const BRAWL={};
const fk=k=>[...k[0],...k.slice(1).flat()];
function brawl(n){if(BRAWL[n])return BRAWL[n];const L=[['directo','cruzado'],['ascendente'],['directo','zurdo','gancho','ascendente']][n],g=fk(FG),K=[[0,g],[.05,g]],hits=[];let t=.05;
 L.forEach((q,i)=>{const P=PUNCH[q],quick=q=='directo',t0=t+(quick?.15:i?.20:.24),t1=t0+(quick?.03:i?.08:.16),t2=t1+.10;K.push([t0,fk(P.w)],[t1,fk(P.w).map((v,a)=>a<5?v+(v-g[a])*.05:v)]);if(P.m)K.push([t1+.05,fk(P.m)]);t=t2+(i<L.length-1?(quick?.07:.15):.30);K.push([t2,fk(P.z)],[t,fk(P.z).map((v,a)=>lerp(v,g[a],.07))]);hits.push({t0:t1,t1:t2,fist:'Fingers'+P.h,type:P.type})});
 const dur=t+.42;K.push([dur-.05,g],[dur,g]);const Q=K.map(([q,v])=>[q/dur,v]),e=.02/dur;
 return BRAWL[n]={dur,hits,f:t=>{const v=pt(t,Q),b=v.slice(0,5),dv=abs(pt(min(1,t+e),Q)[4]-pt(max(0,t-e),Q)[4]),p=stand(b,{lift:min(.03,dv*.6)}),a=i=>v.slice(i,i+3);p.arm={L:{up:undo(a(5),b,1),fore:undo(a(8),b,1),tw:0},R:{up:undo(a(11),b,-1),fore:undo(a(14),b,-1),tw:0}};p.fist=1;return p}}}
export const brawler=t=>{const f=brawl(0).f(0),b=sin(t*TAU),q=sin(t*TAU-.8);f.hips.p[1]+=.006*b;f.chest[0]-=.02*b;f.arm.L.fore[1]+=.05*q;f.arm.R.fore[1]+=.05*b;return f};
function kick(t){const c=ss(.12,.30,t)*(1-ss(.62,.84,t)),x=ss(.20,.45,t)*(1-ss(.48,.74,t)),y=sin(PI*sat((t-.10)/.78)),p=stand([lerp(-.45,-.15,c),lerp(.05,-.12,c),.10-.24*x,0,0]);p.hips.p[2]=lerp(-.006,.050,c);p.hips.p[1]=lerp(-.040,-.020,c);p.foot.R={x:lerp(.040,-.010,c),yaw:lerp(.72,.05,c),z:lerp(-.080,.13,c)+.30*x,y:.20*c+.20*x,pitch:lerp(-.16,-.35,c)+.95*x,toe:1-c};p.foot.L.z=lerp(.085,.045,c);p.foot.L.yaw=lerp(.1,.5,c);p.arm={L:{up:[.5,-.8,.45],fore:[-.1,.75,.7]},R:{up:[.55,-1,lerp(.12,-.35,x)],fore:[-.05,lerp(.95,.1,x),.62]}};p.fist=1;p.kick=1;return p}
// ---- a portrait with the weapon
export const PORTRAIT=same({una:{at:[-.62,-.24,.34],d:[-.16,.80,-.58],e:[0,.6,.8]},daga:{at:[-.34,-.30,.68],d:[.62,.76,.20],e:[0,-.2,1]},estoque:{at:[-.20,-.10,.62],d:[.05,1,.04],e:[0,0,1]},sombrilla:{at:[-.44,-.36,.42],d:[.14,.90,-.42]},taza:{at:[-.30,-.34,.66],d:[0,1,.02],e:[.45,0,1]},
 dos:{at:[-.02,-.40,.62],d:[.0,-1,.10],e:[-1,0,0],two:1,plant:1},asta:{at:[-.66,-.24,.34],d:[-.06,1,.02],e:[0,0,1]},corte:'asta',baston:'asta',baculo:'asta',lanzar:'asta',cerbatana:'asta',
 arco:{at:[-.70,-.44,.36],d:[.10,1,.16],e:[-.3,0,1]},ballesta:{at:[-.60,-.46,.36],d:[-.12,.90,-.40],e:[-1,0,0]},fusil:'ballesta',pistola:{at:[-.40,.02,.46],d:[.10,1,.12],e:[-1,0,0]},
 dardo:{at:[-.34,.0,.56],d:[.4,.6,.6]},mangual:{at:[-.60,-.18,.36],d:[-.1,.95,.3]},latigo:{at:[-.60,-.40,.40],d:[-.2,-.2,.95]},honda:{at:[-.52,-.06,.5],d:[0,-1,.1]},red:{at:[-.60,-.10,.4],d:[-.1,-1,.1]}});
export function portrait(g,t){const a=sin(t*TAU),p={hips:{p:[-.016,-.010+.0016*a,0],r:[0,.08,-.07]},spine:[0,-.02,.06],chest:[-.05-.016*a,-.05,.05],lift:.02*a,neck:[0,0,-.02],head:[-.03,-.10+.02*a,-.05],foot:{L:{x:.040,yaw:.40,z:.022},R:{x:.010,yaw:.14}},arm:{L:{waist:[.030,.014,.012],pole:[1,.05,-.55],hand:[0,0,.35]},R:{}}};
 if(!g?.side)return p;const q=PORTRAIT[g.kind],G=GUARD[g.kind];p.wield=wield(flat({...q,b:G.b},G),{...q},{plant:q.plant});if(q.two){p.hips.r[1]=0;p.chest[1]=0;p.head[1]=0}return p}
// ---- waiting with the weapon: calm, weight on one leg, breathing
const HIPHAND={waist:[.030,.014,.012],pole:[1,.05,-.55],hand:[0,0,.35]},CHIN={chin:[.040,-.062,.026],pole:[.75,-1,.45]};
const WAIT=same({una:{at:[-.50,-.80,.26],d:[.10,-.56,.82],e:[0,-.8,-.5],free:HIPHAND,y:-.30},sombrilla:'baculo',taza:{at:[-.34,-.40,.62],d:[0,1,.02],e:[.35,0,1],free:HIPHAND,y:-.12},estoque:{at:[-.48,-.78,.30],d:[.16,-.70,.70],e:[-.2,-.7,-.6],free:HIPHAND,y:.25},daga:{at:[-.40,-.62,.40],d:[.42,-.62,.66],e:[0,-.7,-.7],free:HIPHAND,y:-.35},
 dos:{at:[-.16,-.60,.56],d:[-.52,-.66,.54],e:[-.4,-.4,-.8],two:1,y:.18},asta:{at:[-.66,-.26,.30],d:[-.02,1,.03],e:[0,0,1],free:HIPHAND,y:-.10},corte:{at:[-.44,-.74,.34],d:[.90,-.28,.30],e:[-.1,-1,.1],two:1,y:-.12},baston:{at:[-.38,-.62,.40],d:[.84,.42,.20],e:[0,0,1],two:1,y:-.1},
 baculo:{at:[-.60,-.30,.40],d:[-.02,1,.04],e:[0,0,1],free:HIPHAND,y:-.15},lanzar:'asta',cerbatana:'asta',arco:{at:[-.56,-.74,.30],d:[.10,.52,.84],e:[0,-.84,.52],free:HIPHAND,y:-.2},ballesta:{at:[-.44,-.52,.46],d:[.46,-.56,.66],e:[-1,0,0],free:HIPHAND,y:-.2},fusil:{at:[-.44,-.40,.44],d:[.10,.94,-.30],e:[-1,0,0],free:HIPHAND,y:-.2},
 pistola:{at:[-.44,-.02,.44],d:[.08,1,.10],e:[-1,0,0],free:HIPHAND,y:-.25},dardo:{at:[-.38,-.30,.56],d:[.3,.5,.8],e:[0,-1,0],free:HIPHAND,y:-.2},mangual:{at:[-.56,-.48,.44],d:[-.1,.82,.55],e:[0,-.4,.9],free:HIPHAND,y:-.25},latigo:{at:[-.56,-.66,.44],d:[-.1,-.1,1],e:[0,-1,0],free:HIPHAND,y:-.25},honda:{at:[-.52,-.30,.5],d:[0,-1,.1],e:[0,.1,1],free:HIPHAND,y:-.2},red:{at:[-.60,-.20,.4],d:[-.1,-1,.1],e:[0,.1,1],free:HIPHAND,y:-.2}});
// a katana rests level across the back of the hips while its owner thinks
const KATANA={at:[-.52,-.84,-.02],d:[.62,-.38,-.68],e:[.1,-.8,.5],free:CHIN,y:-.12};
export function wait(g,t){const b=sin(t*TAU),q=sin(t*TAU-.9),w=g?.side&&(g.type=='katana'?KATANA:WAIT[g.kind]),y=w?.y??-.22,p={hips:{p:[.014,-.020+.0030*b,0],r:[.01,y*.55,.050]},spine:[.01,y*.2,-.030],chest:[-.02-.026*b,y*.25,-.030],lift:.030*b,neck:[0,-y*.4,.01],head:[.02+.022*q,-y*.6,.02],foot:{L:{x:.030,yaw:.30,z:.030},R:{x:.034,yaw:.46,z:-.022}},arm:{L:{...HIPHAND},R:{...CHIN}}};
 if(!w)return p;const v=flat({at:[w.at[0],w.at[1]+.016*q,w.at[2]],d:[w.d[0],w.d[1]+.016*b,w.d[2]],e:w.e,b:[0,0,0,0,0]},GUARD[g.kind]);p.arm={L:{...(w.free||HIPHAND)},R:{}};p.wield={at:v.slice(0,3),d:v.slice(3,6),e:v.slice(6,9),two:w.two,edge:1,rest:/asta|baculo|baston|lanzar/.test(g.kind)&&!w.two};return p}
// swap sides of a whole pose
export function mirror(p,k){const o={...p},f=v=>v&&[v[0],-v[1],-v[2]],x=v=>v&&[-v[0],v[1],v[2]];o.hips={p:x(p.hips.p),r:f(p.hips.r)};for(const b of['spine','chest','neck','head'])o[b]=f(p[b]);o.foot={L:p.foot.R,R:p.foot.L};o.arm={L:p.arm.R,R:p.arm.L};
 // stocks and grips keep their top side up
 const up=/ballesta|fusil|pistola/.test(k);if(p.wield)o.wield={...p.wield,at:x(p.wield.at),d:x(p.wield.d),e:up?p.wield.e.map((v,i)=>i?-v:v):x(p.wield.e),offAt:x(p.wield.offAt)};return o}
