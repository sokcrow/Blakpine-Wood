// stances.js — named ways of waiting with a weapon (IDLE) and of standing ready (READY). Each says which weapon families it suits; 'natural' is the family's own pose.
// Same space as combat.js: at = main hand in arm lengths from the middle of the shoulders, d = where the weapon points, e = where its edge looks. Written for the right hand.
import {GUARD,stand,guard,wait,brawler} from './combat.js';
const {sin,PI,hypot}=Math,TAU=2*PI,nrm=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)};
const HIP={waist:[.030,.014,.012],pole:[1,.05,-.55],hand:[0,0,.35]},CHIN={chin:[.040,-.062,.026],pole:[.75,-1,.45]},DOWN={up:[.30,-1,.03],fore:[.14,-1,.20]};
const SHORT='una daga estoque sombrilla',LONG='asta corte baston baculo lanzar',GUNS='ballesta fusil';
// w: weapon by family (or * for the rest) · free: other arm · y: turn of the body · sway: weight on a leg · feet · head: [nod, turn, tilt] added
export const IDLE={
 natural:{n:'Natural'},
 baja:{n:'Baja al frente',f:SHORT+' dos arco pistola mangual latigo '+GUNS,free:DOWN,y:-.30,w:{'*':{at:[-.46,-.90,.20],d:[.34,-.60,.72],e:[-.1,-.8,-.6]},dos:{at:[-.44,-.88,.22],d:[.42,-.50,.76],e:[-.1,-.8,-.6]},corte:{at:[-.46,-.90,.16],d:[.42,-.46,.78],e:[-.1,-.9,-.4]},arco:{at:[-.48,-.86,.16],d:[.10,.40,.90],e:[0,-.9,.4]},pistola:{at:[-.46,-.90,.14],d:[.06,-.90,.42],e:[-1,0,0]},ballesta:{at:[-.46,-.84,.20],d:[.20,-.62,.75],e:[-1,0,0]},fusil:{at:[-.46,-.84,.20],d:[.20,-.55,.80],e:[-1,0,0]},mangual:{at:[-.50,-.78,.24],d:[.1,.3,.95],e:[0,-.9,.4]},latigo:{at:[-.48,-.88,.20],d:[.1,-.3,.95],e:[0,-1,0]}}},
 atras:{n:'Arrastrada atrás',f:SHORT+' dos asta corte baston',free:DOWN,y:.34,head:[.03,.08,0],w:{'*':{at:[-.58,-.84,-.06],d:[-.80,-.56,-.06],e:[-.4,-.7,.6],loose:1},asta:{at:[-.58,-.80,-.02],d:[-.84,-.42,-.16],e:[-.3,-.9,.3],loose:1},corte:{at:[-.58,-.80,-.02],d:[-.84,-.42,-.14],e:[-.3,-.9,.3],loose:1}}},
 hombro:{n:'Al hombro',f:'una sombrilla dos asta corte baston lanzar cerbatana '+GUNS,free:HIP,y:.12,sway:1.3,head:[-.02,.10,.05],w:{'*':{at:[-.66,-.24,.44],d:[.12,.40,-.90],e:[.5,.8,.3]},una:{at:[-.64,-.20,.40],d:[.12,.50,-.85],e:[.5,.8,.3]},asta:{at:[-.62,-.30,.40],d:[.26,.44,-.86],e:[.1,.8,.5]},corte:{at:[-.62,-.30,.40],d:[.22,.48,-.85],e:[.1,-.8,-.5]},fusil:{at:[-.52,-.56,.46],d:[.10,.86,-.50],e:[-1,0,0]},ballesta:{at:[-.58,-.40,.44],d:[.06,.70,-.71],e:[-1,0,0]}}},
 cruzada:{n:'Cruzada a dos manos',f:'dos asta corte baston fusil',y:-.18,w:{'*':{at:[-.40,-.76,.36],d:[.92,-.30,.22],e:[-.1,-1,.1],two:1},dos:{at:[-.12,-.72,.46],d:[.88,-.36,.30],e:[-.1,-1,.1],two:1},fusil:{at:[-.34,-.58,.40],d:[.74,.62,.24],e:[-.7,.7,0],two:1}}},
 diagonal:{n:'Baja con una mano',f:LONG,free:DOWN,y:-.26,w:{'*':{at:[-.54,-.86,.10],d:[.42,-.62,.66],e:[-.1,-.8,-.6]}}},
 plantada:{n:'Plantada en el suelo',f:'una estoque sombrilla dos cerbatana '+LONG,free:HIP,y:-.10,w:{'*':{at:[-.70,-.30,.34],d:[-.02,1,.03],e:[0,0,1],rest:1},dos:{at:[-.02,-.52,.56],d:[0,-1,.08],e:[-1,0,0],two:1,plant:1},una:{at:[-.36,-.70,.46],d:[.06,-1,.10],e:[-1,0,0],plant:1},sombrilla:'una',estoque:'una'}},
 pensar:{n:'Mano al mentón',f:SHORT+' dos corte arco pistola mangual latigo honda red dardo puños '+GUNS,free:CHIN,y:-.14,head:[.05,0,.03],w:{'*':{at:[-.56,-.84,.04],d:[.40,-.58,.62],e:[0,-.8,-.5]},pistola:{at:[-.46,-.90,.10],d:[.06,-.92,.36],e:[-1,0,0]},ballesta:{at:[-.48,-.84,.14],d:[.14,-.62,.76],e:[-1,0,0]},fusil:{at:[-.48,-.84,.14],d:[.14,-.55,.80],e:[-1,0,0]},arco:{at:[-.50,-.86,.10],d:[.10,.40,.90],e:[0,-.9,.4]},mangual:{at:[-.52,-.74,.20],d:[.1,.4,.9],e:[0,-.9,.4]},honda:{at:[-.52,-.60,.30],d:[0,-1,.1],e:[0,.1,1]},red:{at:[-.60,-.36,.30],d:[-.1,-1,.1],e:[0,.1,1]},dardo:{at:[-.48,-.76,.24],d:[.2,-.3,.9],e:[0,-1,0]}}},
 revisar:{n:'Revisar el filo',f:'una daga estoque dos',y:-.16,head:[.06,-.10,-.05],look:1,w:{'*':{at:[-.34,-.52,.50],d:[.62,.62,.34],e:[-.5,.6,-.3]}}},
 saludo:{n:'Saludo de esgrima',f:'una daga estoque dos',free:DOWN,y:.0,sway:.3,close:1,w:{'*':{at:[-.05,-.26,.66],d:[0,1,.05],e:[-1,0,0]},dos:{at:[-.05,-.40,.60],d:[0,1,.06],e:[-1,0,0],two:1}}},
 puno:{n:'Acomodar el puño',f:'puños',y:.10,close:1,head:[.10,-.05,0],arms:{L:{to:[.0,-.42,.54],pole:[1,-.7,-.1]},R:{to:[.12,-.50,.46],pole:[1,-.7,-.1]}}},
 jarras:{n:'Manos en la cintura',f:'puños',y:-.10,arms:{L:HIP,R:HIP}},
 relajada:{n:'Brazos sueltos',f:'puños',y:-.22,arms:{L:DOWN,R:DOWN}}};
// b: [hip turn, chest turn, lean, crouch, front foot step] · wide: [how far apart to the sides, front to back]
export const READY={
 natural:{n:'Natural'},
 abierta:{n:'Abierta, arma abajo',f:SHORT+' mangual latigo dos corte asta',b:[-.62,.10,.16,.055,.05],wide:[.035,.05],free:{up:[.50,-.62,.70],fore:[.05,.62,.90]},w:{'*':{at:[-.52,-.74,.24],d:[.20,-.38,.90],e:[0,-1,-.3]},mangual:{at:[-.54,-.58,.30],d:[.1,.5,.86],e:[0,-.8,.5]},latigo:{at:[-.56,-.60,.34],d:[.1,.2,.97],e:[0,-1,0]},dos:{at:[-.24,-.70,.50],d:[.20,-.40,.90],e:[0,-1,-.4],two:1},corte:{at:[-.40,-.72,.26],d:[.30,-.30,.90],e:[0,-1,-.3],two:1},asta:{at:[-.44,-.70,.10],d:[.24,-.26,.93],e:[0,-1,-.3],two:1}}},
 cola:{n:'De cola, arma atrás',f:'una sombrilla estoque dos corte asta',b:[-.80,-.10,.20,.055,.05],wide:[.03,.05],free:{up:[.40,-.60,.80],fore:[-.20,.55,.90]},w:{'*':{at:[-.50,-.74,.10],d:[-.84,-.50,-.06],e:[-.4,-.7,.6],loose:1},dos:{at:[-.10,-.66,.52],d:[-.80,-.44,.10],e:[-.3,-.8,.4],two:1},corte:{at:[-.10,-.66,.52],d:[-.86,-.26,-.20],e:[-.3,-.9,.3],two:1},asta:'corte'}},
 alta:{n:'Alta, sobre el hombro',f:'una dos estoque',b:[-.66,-.16,.12,.03,.03],wide:[.02,.03],free:{up:[.36,-.34,.95],fore:[.02,.40,1]},w:{'*':{at:[-.56,.10,.20],d:[.06,.62,-.60],e:[0,.6,.8]},dos:{at:[-.42,.04,.34],d:[.10,.86,-.42],e:[0,.4,.9],two:1},corte:{at:[-.46,-.12,.26],d:[.02,.84,-.40],e:[0,.4,.9],two:1},estoque:{at:[-.52,.22,.26],d:[.14,-.08,1],e:[0,-1,0]}}},
 cerrada:{n:'Boxeo cerrado',f:'puños',b:[-.48,.04,.26,.045,.02],wide:[.04,.03],arms:{L:{up:[.30,-.95,.52],fore:[-.34,.72,.80]},R:{up:[.40,-1,.18],fore:[-.40,1,.62]}}},
 marcial:{n:'Marcial, mano al frente',f:'puños',b:[-1.0,.12,.10,.115,.09],wide:[.02,.06],open:1,arms:{L:{up:[.42,-.24,1],fore:[.20,.26,1]},R:{up:[.72,-.72,-.34],fore:[.42,-.10,.92]}}}};
// a sword salutes and is inspected, a mace is not; only what reaches the floor from the hand is planted; the arm with a shield has no gestures
const fits=(T,k,g)=>k=='natural'||!!T[k]?.f.split(' ').includes(g?.side?g.kind:'puños')&&!(g?.blunt&&/revisar|saludo/.test(k))&&!(g?.shield&&/pensar|revisar|puno|jarras/.test(k))&&!(k=='plantada'&&!LONG.split(' ').includes(g.kind)&&g.up<.40);
export const stancesFor=(T,g)=>Object.keys(T).filter(k=>fits(T,k,g));
const of=(q,k)=>{let v=q.w[k]||q.w['*'];return typeof v=='string'?q.w[v]:v};
const wieldOf=(v,g,a,b)=>({at:[v.at[0],v.at[1]+a,v.at[2]],d:nrm([v.d[0],v.d[1]+b,v.d[2]]),e:nrm(v.e),two:v.two,edge:v.loose?0:1,rest:v.rest,plant:v.plant,...(g.kind=='arco'||g.kind=='cerbatana'?{show:0}:{})});
export function idle(g,t,name){if(!name||name=='natural'||!fits(IDLE,name,g))return wait(g,t);const q=IDLE[name],b=sin(t*TAU),s=sin(t*TAU-.9),y=q.y,k=q.sway??1,H=q.head||[0,0,0],c=q.close;
 const p={hips:{p:[.014*k,-.018+.0032*b,0],r:[.01,y*.55,.050*k]},spine:[.01,y*.2,-.030*k],chest:[-.02-.026*b,y*.25,-.030*k],lift:.030*b,neck:[0,-y*.4,.01],head:[.02+.022*s+H[0],-y*.6+H[1],.02+H[2]],foot:{L:{x:c?.006:.030,yaw:c?.16:.30,z:c?.012:.030},R:{x:c?.006:.034,yaw:c?.22:.46,z:c?-.008:-.022}},arm:{}};
 const sag=a=>a.up?{...a,fore:[a.fore[0],a.fore[1]+.03*s,a.fore[2]]}:a.to?{...a,to:[a.to[0],a.to[1]+.012*s,a.to[2]]}:a;
 if(!g?.side){const A=q.arms||{L:HIP,R:q.free};p.arm={L:sag(A.L),R:sag(A.R)};return p}
 const v=of(q,g.kind);p.wield=wieldOf(v,g,.014*s,.016*b);
 // the other hand follows the flat of the blade, near the middle of short ones
 const free=q.look?(()=>{const n=Math.min(.60,g.up*.62/.30);return{to:v.at.map((a,i)=>a+p.wield.d[i]*n+[.03,-.07,.03][i]),pole:[1,-.6,-.1]}})():sag(q.free||HIP);p.arm={L:free,R:{}};return p}
export function ready(g,t,name,c){if(!name||name=='natural'||!fits(READY,name,g))return g?.side?guard(g.kind,t):c.gaunt?brawler(t):null;const q=READY[name],b=sin(t*TAU),s=sin(t*TAU-.8),p=stand(q.b),A=q.arms;
 p.hips.p[1]+=.006*b;p.chest[0]-=.018*b;for(const f of['L','R']){p.foot[f].x+=q.wide[0];p.foot[f].z+=(f=='L'?1:-1)*q.wide[1]}
 const sag=a=>({...a,fore:[a.fore[0],a.fore[1]+.05*s,a.fore[2]]});
 if(!g?.side){p.arm={L:sag(A.L),R:sag(A.R)};p.fist=q.open?0:1;return p}
 p.arm={L:sag(q.free||HIP),R:{}};p.wield=wieldOf(of(q,g.kind),g,.012*b,.014*s);return p}
