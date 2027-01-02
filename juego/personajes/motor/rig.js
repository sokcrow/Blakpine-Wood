// rig.js — skeleton, poses and looping clips. A clip describes intent (where feet stand, where arms point or reach);
// bake() solves it for the proportions of one character and simulates hair and cloth, so viewer and GLB play the same frames.
import {CARRY,GUARD,guard,attack,duration,portrait,mirror} from './combat.js';
import {idle,ready} from './stances.js';
import {walk,run,rest} from './gait.js';
import {FINGERS,HANDBONES,SHAPES} from './hand.js';import {FORMAS,cerrar} from './mano.js';
import {TAILS,poseTail,moodOf} from './tail.js';import {poseEars} from './fiera.js';
import {WINGBONES,WINGUP,poseWings} from './wing.js';
import {FAEBONES,FAEUP,poseFae} from './fae.js';
import {HELP,HELPUP,helpers} from './hip.js';
// skirts and coat tails hang from eight columns around the hips, each with a knee; a cape has a back and two wings
export const SLIDE=['SkirtF','SkirtB','SkirtBL','SkirtBR'];
export const COLS={SkirtF:0,SkirtFL:46,SkirtSL:94,SkirtBL:140,SkirtB:180,SkirtBR:-140,SkirtSR:-94,SkirtFR:-46};
export const CLOTH=[...Object.keys(COLS),...Object.keys(COLS).map(k=>k+'Low'),'Cape','CapeLow','CapeL','CapeLMid','CapeLLow','CapeR','CapeRMid','CapeRLow','Pendant','HairBack','HairTip','HairL','HairR'];
const BODY=['Hips','Spine','Chest','Neck','Head',...[...'LR'].flatMap(s=>['Shoulder','UpperArm','Forearm','Hand','Fingers','Thumb',...HANDBONES].map(b=>b+s)),...[...'LR'].flatMap(s=>['Thigh','Shin','Foot','Toes'].map(b=>b+s))];
export const BONES=[...BODY,...CLOTH,'WeaponL','WeaponR','Gear1','Gear2','Gear3','Gear4','Jaw',...TAILS,...WINGBONES,...FAEBONES,...HELP,'EarL','EarR'];
export const PARENT={Hips:null,Spine:'Hips',Chest:'Spine',Neck:'Chest',Head:'Neck',Cape:'Chest',CapeLow:'Cape',CapeL:'Chest',CapeR:'Chest',CapeLMid:'CapeL',CapeRMid:'CapeR',CapeLLow:'CapeLMid',CapeRLow:'CapeRMid',Pendant:'Chest',HairBack:'Head',HairTip:'HairBack',HairL:'Head',HairR:'Head',Jaw:'Head',EarL:'Head',EarR:'Head'};
// moving parts of a weapon (string and arrow, chain, lash) hang from the hand that holds it
for(let i=1;i<5;i++)PARENT['Gear'+i]=i>1?'Gear'+(i-1):'WeaponR';
export const clipsOf=ch=>Object.keys(CLIPS).filter(k=>(!CLIPS[k].kid||ch.kid)&&(!CLIPS[k].lie||ch.lie)&&(!CLIPS[k].wings||ch.wing&&(!CLIPS[k].fae||ch.wing.fae)));
export const parentOf=(ch,b)=>b=='Gear1'&&ch.grip?.side=='L'?'WeaponL':PARENT[b];
TAILS.forEach((b,i)=>PARENT[b]=i?TAILS[i-1]:'Hips');
Object.assign(PARENT,WINGUP,FAEUP,HELPUP);
for(const k in COLS){PARENT[k]='Hips';PARENT[k+'Low']=k}
for(const s of'LR')Object.assign(PARENT,{['Weapon'+s]:'Hand'+s,['Shoulder'+s]:'Chest',['UpperArm'+s]:'Shoulder'+s,['Forearm'+s]:'UpperArm'+s,['Hand'+s]:'Forearm'+s,['Fingers'+s]:'Hand'+s,['Thumb'+s]:'Hand'+s,['ThumbTip'+s]:'Thumb'+s,...Object.fromEntries(FINGERS.flatMap(f=>[[f+s,'Fingers'+s],[f+'Tip'+s,f+s],[f+'End'+s,f+'Tip'+s]])),['Thigh'+s]:'Hips',['Shin'+s]:'Thigh'+s,['Foot'+s]:'Shin'+s,['Toes'+s]:'Foot'+s});
const {sin,cos,PI,max,min,sqrt,hypot,abs}=Math,TAU=2*PI;
// ---- vectors and quaternions [x,y,z,w]
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
const lerp=(a,b,t)=>a+(b-a)*t,sat=v=>min(1,max(0,v)),ss=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],qi=q=>[-q[0],-q[1],-q[2],q[3]],rot=(q,v)=>{const t=mul(cross(q,v),2);return add(add(v,mul(t,q[3])),cross(q,t))},ax=(a,t)=>[...mul(nrm(a),sin(t/2)),cos(t/2)];
export const quat=([x,y,z])=>qm(qm(ax([1,0,0],x),ax([0,1,0],y)),ax([0,0,1],z));
export const slerp=(a,b,t)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];const s=d<0?-1:1;d=abs(d);let p=1-t,q=t;if(d<.9995){const o=Math.acos(d),k=sin(o);p=sin(p*o)/k;q=sin(q*o)/k}const r=a.map((v,i)=>v*p+b[i]*q*s),l=hypot(...r);return r.map(v=>v/l)};
const arc=(a,b)=>{const c=cross(a,b),r=[...c,1+dot(a,b)],l=hypot(...r);return l<1e-6?[0,0,1,0]:r.map(v=>v/l)};
// rotation that takes (direction d0, hinge n0) to (d1, n1)
const frame=(d0,n0,d1,n1)=>{const q=arc(d0,d1),n=rot(q,nrm(sub(n0,mul(d0,dot(d0,n0))))),m=nrm(sub(n1,mul(d1,dot(d1,n1))));return qm(ax(d1,Math.atan2(dot(cross(n,m),d1),dot(n,m))),q)};
// two bones from s to t: directions of both and the hinge; pole = side the elbow or knee points to
const ik=(s,t,a,b,pole)=>{const v=sub(t,s),d=nrm(v),l=min(max(hypot(...v),abs(a-b)+.004),(a+b)*.998),p=nrm(sub(pole,mul(d,dot(d,pole)))),c=(a*a+l*l-b*b)/(2*a*l),e=add(mul(d,c*a),mul(p,sqrt(max(0,1-c*c))*a));return[nrm(e),nrm(sub(mul(d,l),e)),cross(d,mul(p,-1))]};
// ---- timing helpers
const key=(t,K)=>{let i=0;while(i<K.length-2&&K[i+1][0]<t)i++;const k=ss(K[i][0],K[i+1][0],t),a=K[i][1],b=K[i+1][1];return Array.isArray(a)?a.map((v,j)=>lerp(v,b[j],k)):lerp(a,b,k)};
const mix=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k));
// a hand on the hip, fingers forward
const HIP={waist:[.036,.012,-.012],pole:[1,.05,-.55],shape:'cadera',palm:[[-.12,-.45,.9],[0,.85,.5]]};
const REST_ARM={up:[.30,-1,.02],fore:[.14,-1,.26],hand:[0,0,0]};
// breathing shared by every standing pose
const alive=(t,k=1)=>{const b=sin(t*TAU);return{b,chest:[-.018*b*k,0,0],lift:.018*b*k,y:.0016*b*k}};
const both=a=>({L:a,R:a});
// one leg of a walk or run: stance slides back on the floor, swing carries it forward; pitch>0 = toes up
const step=(p,o)=>{p-=Math.floor(p);if(p<o.duty){const u=p/o.duty;return{z:o.S*(1-2*u)+(o.z||0),y:0,pitch:o.strike*(1-ss(0,.2,u))-o.push*ss(.5,1,u)**1.3,toe:1}}
 const v=(p-o.duty)/(1-o.duty);return{z:lerp(-o.S,o.S,v+(ss(0,1,v)-v)*.6)+(o.z||0),y:o.lift*sin(PI*v**.85)**1.15,pitch:lerp(-o.push-(o.kick||0)*sin(PI*min(1,v*1.25)),o.strike,ss(.12,.9,v)),toe:1-ss(0,.35,v)}};
const swingArm=(a,out,bend,cr=0)=>({up:[out,-cos(a),sin(a)],fore:[out*.35-cr*max(0,a),-cos(a+bend),sin(a+bend)]});
const pose=(tall,f=tall)=>({tall:f==tall?1:tall,dur:3.6,kind:'pose',n:24,f:(t,c)=>{const a=alive(t),p=f(a,t,c);p.hips??={};p.hips.p=add(p.hips.p||[0,0,0],[0,a.y-.004,0]);p.chest=add(p.chest||[0,0,0],a.chest);p.lift=(p.lift||0)+a.lift;return p}});
export const CLIPS={
 'Pose A':{dur:1,kind:'pose',n:1,f:null},
 Reposo:{dur:4,slow:'rtempo',kind:'anim',n:48,f:rest},
 Caminar:{dur:1.04,slow:'tempo',kind:'anim',n:40,go:.55,f:(t,c)=>walk(t,c,step)},
 Correr:{dur:.64,slow:'tempo',kind:'anim',n:32,go:1.5,f:(t,c)=>run(t,c,step)},
 Saltar:{tall:1.32,dur:1.5,kind:'anim',n:60,f:(t,c)=>{const y=key(t,[[0,-.006],[.22,-.105],[.33,.02]]),air=sat((t-.33)/.30),h=t>.33&&t<.63?.17*4*air*(1-air):0,l=t<=.33?y:t<.63?lerp(.02,-.02,air)+h:key(t,[[.63,-.02],[.73,-.10],[.94,-.006],[1,-.006]]);
  const cr=key(t,[[0,0],[.22,1],[.34,-.25],[.5,.1],[.64,.1],[.73,.85],[.94,0],[1,0]]),tuck=ss(.33,.44,t)*(1-ss(.50,.63,t)),pt=t<.33?-.6*ss(.25,.33,t):t<.63?lerp(-.6,.12,ss(.45,1,air)):.12*(1-ss(.63,.67,t));
  const A=key(t,[[0,[.32,-1,.05]],[.19,[.42,-.9,-.75]],[.27,[.85,-.55,.25]],[.36,[.75,.75,.45]],[.5,[1,.35,.2]],[.64,[.9,-.2,.35]],[.75,[.5,-1,.35]],[.95,[.32,-1,.05]],[1,[.32,-1,.05]]]),B=key(t,[[0,[.14,-1,.28]],[.19,[.2,-1,-.35]],[.27,[.55,-.25,.95]],[.36,[.35,1,.35]],[.5,[.6,.8,.35]],[.64,[.7,.1,.6]],[.75,[.25,-.75,.8]],[.95,[.14,-1,.28]],[1,[.14,-1,.28]]]);
  const F=z=>({x:.016,yaw:.12,z:z*tuck,y:h+(tuck*.06),pitch:pt,toe:t<.35||t>.6?1:.3});return{hips:{p:[0,l,-.045*max(0,cr)],r:[.42*cr,0,0]},spine:[.20*cr,0,0],chest:[.12*cr,0,0],neck:[-.15*cr,0,0],head:[-.38*cr,0,0],foot:{L:F(.02),R:F(-.05)},arm:both({up:A,fore:B,hand:[0,0,0]})}}},
 // only for who has wings: the body rises with each downstroke and the legs trail
 Volar:{wings:1,tall:1.5,dur:1.3,kind:'anim',n:52,go:.9,f:(t,c)=>{const a=2*t*TAU,b=sin(a-.5),d=sin(t*TAU),h=.27+.028*b;return{hips:{p:[.012*d,h,-.03],r:[.50+.05*sin(a-1.2),0,.03*d]},spine:[.06,0,0],chest:[.05-.04*b,0,-.02*d],lift:.03,neck:[-.20,0,0],head:[-.38-.03*b,0,0],foot:{L:{x:.004,y:h+.05+.012*sin(a-1.6),z:-.20,pitch:-.75,toe:.3},R:{x:.004,y:h+.02+.012*sin(a-2),z:-.15,pitch:-.7,toe:.3}},arm:both({up:[.42,-1,-.10+.05*b],fore:[.22,-1,.30],hand:[0,0,0]})}}},
 // a fairy hangs in the air upright, with loose legs
 Flotar:{wings:1,fae:1,tall:1.26,dur:2.4,kind:'anim',n:60,f:(t,c)=>{const a=t*TAU,b=sin(a),h=.20+.022*b;return{hips:{p:[.010*sin(a+1),h,0],r:[.10+.03*sin(a-.8),.05*sin(a+.6),.02*b]},spine:[.02,0,0],chest:[-.05-.02*b,0,-.02*sin(a+1)],lift:.02+.01*b,neck:[-.04,0,.02],head:[-.02-.02*b,.03*sin(a),.05],foot:{L:{x:.010,y:h+.035+.010*sin(a-1.2),z:-.045,pitch:-.95,toe:.4},R:{x:.012,y:h+.105+.010*sin(a-1.6),z:-.13,pitch:-1.05,toe:.4}},arm:{L:{up:[.52,-1,.10+.04*b],fore:[.50,-.85,.35],hand:[0,0,0]},R:{up:[.60,-1,.02-.04*b],fore:[.66,-.80,.28],hand:[0,0,0]}}}}},
 Saludar:{dur:2.4,kind:'anim',n:60,f:(t,c)=>{const w=sin(3*t*TAU),b=sin(t*TAU);return{hips:{p:[.014+.003*b,-.007,0],r:[0,-.05,.05]},spine:[0,.02,-.03],chest:[-.02,.05,-.05+.012*w],lift:.01*b,neck:[0,0,.03],head:[.02,-.04,.10+.03*b],foot:{L:{x:.010,yaw:.14},R:{x:.030,yaw:.34,z:.022}},
  arm:{R:{up:[1,.10+.05*w,.28],fore:[.22+.42*w,1,.30],tw:0,shape:'abierta',palm:[[.12+.42*sin(3*t*TAU-.5),1,.12],[-1,.2,.15]]},L:{up:[.34,-1,.02],fore:[.15,-1,.34],hand:[0,0,0]}}}}},
 Festejar:{tall:1.25,dur:1.1,kind:'anim',n:44,f:(t,c)=>{const p=t*2%1,i=t<.5?1:-1,a=sat((p-.30)/.5),h=p>.30&&p<.80?.075*4*a*(1-a):0,d=p<.30?-.05*ss(0,.22,p)*(1-ss(.22,.30,p))-.006:p<.8?h-.004:-.006-.03*sin(PI*sat((p-.8)/.2)),e=sin(p*TAU-.9),r=sin(t*TAU);return{hips:{p:[0,d,-.01],r:[.05-.05*e,.10*r,.05*r]},spine:[.04-.04*e,0,-.03*r],chest:[-.09,.06*r,-.03*r],head:[-.12+.05*e,.06*r,.08*r],
  foot:{L:{x:.018,yaw:.2,y:h+.04*(h>0&&i>0?sin(PI*a):0),pitch:h?-.5*sin(PI*a):0,toe:.3},R:{x:.018,yaw:.2,y:h+.04*(h>0&&i<0?sin(PI*a):0),pitch:h?-.5*sin(PI*a):0,toe:.3}},arm:both({up:[.72,.62+.24*e,.15],fore:[.22,1,.10-.2*e],tw:0,shape:'puno',hand:[0,0,0]})}}},
 Bailar:{dur:2,kind:'anim',n:64,f:(t,c)=>{const s=sin(t*TAU),b=abs(sin(2*t*TAU)),d=cos(2*2*t*TAU),L=max(0,sin(t*TAU))**1.0,R=max(0,-sin(t*TAU)),w=c.sway;return{hips:{p:[-.030*s,-.020+.008*d,0],r:[.03,.16*s,-.09*s*w]},spine:[.02,-.08*s,.06*s*w],chest:[-.02+.04*d,-.16*s,.07*s],head:[.05*d,.12*s,.12*s],
  foot:{L:{x:.03,yaw:.22,y:0,pitch:-.62*L,toe:1},R:{x:.03,yaw:.22,y:0,pitch:-.62*R,toe:1}},arm:{L:{up:[.62,-.75+.18*d,.30+.45*s],fore:[.05,.35+.35*s,1],hand:[0,0,0]},R:{up:[.62,-.75+.18*d,.30-.45*s],fore:[.05,.35-.35*s,1],hand:[0,0,0]}}}}},
 Relajado:pose((a,t)=>({hips:{p:[.022,-.010,0],r:[0,.10,.085]},spine:[0,-.02,-.07],chest:[0,-.05,-.055],neck:[0,0,.03],head:[.03,-.12+.03*a.b,.05],foot:{L:{x:-.004,yaw:.12},R:{x:.030,yaw:.42,z:.030}},arm:{L:{up:[.28,-1,.02],fore:[.12,-1,.30]},R:{up:[.40,-1,.05],fore:[.14,-1,.42]}}})),
 'Manos en la cintura':pose(a=>({hips:{p:[.012,-.006,0],r:[-.02,-.04,.045]},spine:[-.02,0,-.03],chest:[-.05,.02,-.025],head:[.02,.06,.04+.01*a.b],foot:{L:{x:.018,yaw:.2},R:{x:.034,yaw:.34,z:.012}},arm:both({...HIP})})),
 'Brazos cruzados':pose(a=>({hips:{p:[-.012,-.006,0],r:[0,.05,-.04]},spine:[0,0,.03],chest:[-.03,-.02,.02],lift:.02,head:[.05,-.10,-.04],foot:{L:{x:.030,yaw:.32,z:.014},R:{x:.012,yaw:.16}},arm:{L:{chest:[-.016,-.075,.030],pole:[1,-.75,.30],tw:0,shape:'natural',palm:[[-.95,.05,-.35],[0,1,.1]]},R:{chest:[-.026,-.098,.052],pole:[1,-.75,.30],tw:0,shape:'firme',palm:[[-.80,.22,-.50],[.1,1,.1]]}}})),
 Pensativo:pose(a=>({hips:{p:[.016,-.008,0],r:[0,.06,.06]},spine:[.02,0,-.05],chest:[.02,-.04,-.03],head:[.10,.14,.10+.015*a.b],foot:{L:{x:.006,yaw:.14},R:{x:.028,yaw:.4,z:.024}},arm:{R:{chin:[.040,-.092,.046],pole:[.75,-1,.30],shape:'pensar',palm:[[-.10,1,-.20],[.8,.1,-.6]]},L:{chest:[-.030,-.115,.030],pole:[1,-.8,.1]}}})),
 Señalar:pose(a=>({hips:{p:[.010,-.012,.004],r:[0,.12,.03]},spine:[.02,.05,-.02],chest:[.02,.16,-.02],head:[0,-.26,.02],foot:{L:{x:.022,yaw:.38,z:-.04},R:{x:.012,yaw:.05,z:.055}},arm:{R:{up:[.30,-.10+.01*a.b,1],fore:[.10,.02+.015*a.b,1],tw:0,shape:'senalar'},L:{...HIP}}})),
 'En guardia':{dur:1.1,kind:'pose',n:32,f:(t,c,g)=>{const w=ready(g,t,c.ready,c);if(w)return w;const b=sin(t*TAU),q=sin(t*TAU-.8);return{hips:{p:[0,-.045+.008*b,-.006],r:[.10,-.42,0]},spine:[.08,.10,0],chest:[.08,.04,.015*q],lift:.03,head:[-.16,.28,0],foot:{L:{x:.022,yaw:.12,z:.085},R:{x:.040,yaw:.75,z:-.075,pitch:-.18,toe:1}},arm:{L:{up:[.42,-.72+.05*q,.75],fore:[-.12,.72+.05*q,.85]},R:{up:[.52,-1,.20],fore:[-.22,.95+.05*b,.75]}}}}},
 Victoria:pose(1.14,a=>({hips:{p:[-.012,-.008,0],r:[-.02,.08,-.05]},spine:[-.03,0,.05],chest:[-.07,-.04,.05],head:[-.14,.04,.06],foot:{L:{x:.040,yaw:.36,z:.016},R:{x:.018,yaw:.18}},arm:{R:{up:[.42,1,.12],fore:[.02+.02*a.b,1,.06],tw:0,shape:'paz',palm:[[.06+.04*a.b,1,.04],[-1,.1,.1]]},L:{...HIP}}})),
 'Posar con el arma':{dur:3.6,kind:'pose',n:24,f:(t,c,g)=>portrait(g,t)},
 'Espera con arma':{dur:2.4,kind:'anim',n:40,f:(t,c,g)=>idle(g,t,c.idle)},
 Ataque:{dur:1.3,durOf:(g,c)=>duration(g,0,c),fx:0,kind:'anim',n:52,f:(t,c,g)=>attack(g,t,0,c)},
 'Ataque especial':{dur:1.3,durOf:(g,c)=>duration(g,1,c),fx:1,kind:'anim',n:52,f:(t,c,g)=>attack(g,t,1,c)},
 Combo:{dur:2.6,durOf:(g,c)=>duration(g,2,c),fx:2,kind:'anim',n:104,f:(t,c,g)=>attack(g,t,2,c)},
 // sitting on something as high as the knee: the thighs lie level and the shins stand
 // children sit down on something as high as their knees and rest their hands on them
 // flat on the back, arms at the sides: posed standing and then laid down (see lie in bake). Offered with the hair laid out for it
 Acostada:{lie:1,dur:4.4,kind:'pose',n:24,f:(t,c)=>{const b=sin(t*TAU);return{hips:{p:[0,0,0],r:[0,0,0]},chest:[.012*b,0,0],head:[.10,0,0],foot:both({x:.02,yaw:.22}),arm:both({up:[.34,-.94,.04],fore:[.18,-.98,.10],hand:[0,0,0]})}}},
 Sentado:{kid:1,lap:1,dur:3.6,kind:'pose',n:36,f:(t,c)=>{const b=sin(t*TAU),q=sin(t*TAU-.8);return{hips:{p:[0,-c.seat*.94,-c.seat*.55],r:[-.04,0,.01*b]},spine:[.03,0,0],chest:[.02+.010*b,0,0],neck:[0,.04*q,0],head:[.02,.07*q,.03*b],lift:.012*b,foot:both({x:-.004,yaw:.02,z:c.seat*.42}),arm:both({up:[.24,-1,.42],fore:[-.10,-.45,1],hand:[0,0,0]})}}},
 'Prueba sentada':{lap:1,dur:3,kind:'pose',n:24,f:(t,c)=>{const b=sin(t*TAU);/* the pelvis rolls back, the small of the back goes round with it and the knees part a little */return{hips:{p:[0,-c.seat*.94,-c.seat*.55],r:[-.24,0,0]},spine:[.17,0,0],chest:[.10+.006*b,0,0],neck:[.02,0,0],head:[-.03,0,0],foot:both({x:.026,yaw:.20,z:c.seat*.42}),arm:both({up:[.24,-1,.34],fore:[-.04,-.24,1],hand:[0,0,0]})}}},
 'Prueba de flexión':{dur:3,kind:'pose',n:48,f:t=>{const b=(1-cos(t*TAU))/2;return{hips:{p:[0,-.006-.17*b,-.05*b],r:[.45*b,0,0]},spine:[.15*b,0,0],head:[-.4*b,.3*sin(t*2*TAU)*b,0],foot:{L:{x:.03*b,yaw:.25*b},R:{x:.03*b,yaw:.25*b}},arm:both({up:mix([.30,-1,.02],[.35,-.25,1],b),fore:mix([.14,-1,.26],[.05,.05,1],b)})}}}};
// ---- carrying: the armed hand keeps a carrying pose, its gesture moves to the free hand, and the weapon is aimed in the world
const FREE=/Pose A|Caminar|Correr|Festejar|En guardia|Ataque|Combo|Espera/,SHIELD_ARM={up:[.40,-1,.06],fore:[.12,-.75,.75],tw:0},SHIELD_UP={up:[.34,-.62,.80],fore:[-.42,.30,1],tw:0};
function hold(arm,g){const A={L:{...(arm?.L||REST_ARM)},R:{...(arm?.R||REST_ARM)}},moving=/Caminar|Correr/.test(g.clip),blend=(a,c,k)=>({...c,up:mix(c.up,nrm(a.up||REST_ARM.up),k),fore:mix(c.fore,nrm(a.fore||REST_ARM.fore),k)});
 if(g.side){const s=g.side,o=s=='L'?'R':'L',c={...CARRY[g.kind],tw:0};if(moving)A[s]=blend(A[s],c,g.kind=='dos'?.15:.38);else if(!FREE.test(g.clip)){if(s=='R'&&!g.shield&&/Saludar|Pensativo|Señalar|Victoria/.test(g.clip))A[o]=A[s];A[s]={...c}}}
 if(g.shield&&!/Festejar/.test(g.clip))A[g.shield]=moving?blend(A[g.shield],SHIELD_ARM,.25):{.../guardia|Ataque|Combo|Espera/.test(g.clip)?SHIELD_UP:SHIELD_ARM};return A}
// a direction the weapon can take without its tip or butt entering the floor
const aim=(d,h,g)=>{const lo=max(-1,-max(.02,h-(g.rim||0))/g.up),hi=min(1,h/g.down),y=min(hi,max(lo,d[1]));if(y==d[1])return d;const k=sqrt((1-y*y)/max(1e-6,1-d[1]*d[1]));return nrm(d[0]||d[2]?[d[0]*k,y,d[2]*k]:[0,y,sqrt(1-y*y)])};
// the second hand slides along the handle when its place is out of reach
const slide=(S,o,d,k,R)=>{const v=sub(o,S),b=dot(v,d),q=b*b-dot(v,v)+R*R,z=q>0?sqrt(q):0,x=min(-b+z,max(-b-z,k));return k<0?min(-.045,x):max(.045,x)};
// how the hand closes on a handle: thumb towards the tip, knuckles towards the edge, wrist never bent past its limit
const grasp=(f,wq,g,m,J,s,edge,o=m)=>{const tip=rot(wq,[0,1,0]),ha=g.axis?rot(wq,nrm([0,.35,m*.94])):tip,E=g.axis?tip:rot(wq,[o,0,0]);let h=E;if(!edge&&!g.axis){const p=sub(f,mul(ha,dot(f,ha))),l=hypot(...p);h=nrm(add(p,mul(E,max(0,.4-l)*2)))}
 const c=max(-1,min(1,dot(f,h))),a=Math.acos(c),L=.95;if(a>L){const x=cross(f,h),l=hypot(...x);h=l<1e-4?f:rot(ax(x,L*(1-ss(2,3.05,a))),f)}return frame(nrm(sub(J['Fingers'+s],J['Hand'+s])),[0,0,1],h,ha)};
const LEAN=1.5,KICK=.40,LUNGE=.33,STRIDE=.248/* where the stride of gait.js stops shrinking */;
// blows and runs are measured in legs too: very short ones step, sink and lift less, or the knee would turn over
const shortLegs=(p,k,go)=>{const h=p.hips?.p,z=f=>f&&{...f,y:(f.y||0)*k,z:(f.z||0)*k};return{...p,hips:h?{...p.hips,p:go?[h[0],h[1]-(1-k)*.08,h[2]]:[h[0],h[1]*k,h[2]*k]}:p.hips,foot:p.foot&&{L:z(p.foot.L),R:z(p.foot.R)}}};

// the fingers of one hand, from a shape of hand.js (a name, a list of numbers, or a mix of both by weight)
const shapeOf=(a,c)=>typeof a=='string'?c?.mano&&FORMAS[a]||SHAPES[a]||SHAPES.natural:a,TH0=nrm([.70,.62,.20]);
// the last fold of each finger written out, so any two shapes can be mixed
const full=v=>v.length>15?v:[...v.map((a,i)=>i<8&&i%2?a*.92:a),...[1,3,5,7].map(i=>v[i]*.46+Math.max(0,v[i]-1.52)*.8)];
const gripShape=(J,s,c,g)=>c?.mano&&!g?.axis?cerrar(J,s,c.mano,g?.r||.010):shapeOf('agarre',c);
function fingers(put,J,s,shape,c){const m=s=='L'?1:-1,v=shapeOf(shape,c)||SHAPES.natural,d=nrm(sub(J['Fingers'+s],J['Hand'+s])),z=[0,0,1],p=[m*d[1],-m*d[0],0],W=([a,b,c])=>nrm(add(add(mul(d,a),mul(z,b)),mul(p,c))),t0=W(c?.mano?.t||TH0),raw=v.length>15;
 put('Fingers'+s,[0,0,0,1]);FINGERS.forEach((f,i)=>{put(f+s,qm(ax(p,m*v[8]*(1.5-i)*.8),ax(z,-m*v[i*2])));put(f+'Tip'+s,ax(z,-m*v[i*2+1]*(raw?1:.92)));/* the last joint follows the one before, as tendons do */put(f+'End'+s,ax(z,-m*(raw?v[15+i]:v[i*2+1]*.46+Math.max(0,v[i*2+1]-1.52)*.8)))});
 const a=arc(t0,W(v.slice(9,12))),b=arc(t0,W(v.slice(12,15)));put('Thumb'+s,a);put('ThumbTip'+s,qm(qi(a),b))}
// ---- one frame: intent -> local rotations, with global rotations and positions for whoever comes next
function solve(p,J,c,g){const W=g?.side&&p?.wield;if(p&&g)p={...p,arm:hold(p.arm,g)};let miss=null;const Q={},mv={},G={},X={},I=[0,0,0,1],off=b=>sub(J[b],J[PARENT[b]]);
 const put=(b,q)=>{const P=PARENT[b];Q[b]=q;G[b]=P?qm(G[P],q):q;X[b]=P?add(X[P],rot(G[P],off(b))):J[b]},glob=(b,q)=>put(b,qm(qi(G[PARENT[b]]),q));
 const h=p?.hips||{};put('Hips',quat(h.r||[0,0,0]));X.Hips=add(J.Hips,h.p||[0,0,0]);
 // feet first: the pelvis sinks just enough for every planted leg to reach its foot without locking the knee
 const feet={};if(p){let d=0;for(const s of'LR'){const m=s=='L'?1:-1,F='Foot'+s,T='Thigh'+s,S='Shin'+s,O='Toes'+s,f={x:0,y:0,z:0,yaw:0,pitch:0,toe:1,...(p.foot?.[s]||{})},a0=J[F];/* a kick is measured in legs: short ones lift the foot less */if(p.kick&&f.y>0){const r=min(1,(J[T][1]-a0[1])/KICK)**2;f.y*=r;f.z*=r}const yq=ax([0,1,0],m*f.yaw),fq=qm(yq,ax([1,0,0],-f.pitch)),pv=f.pitch>0?[0,-a0[1],/* a dragon stands on its toes: no heel on the floor */c.toes?J[O][2]-a0[2]-.02:-.028]:[0,J[O][1]-a0[1],J[O][2]-a0[2]+.004]/* pushes off over the joint of the toes */;
  const at=add([a0[0]+m*f.x,a0[1]+f.y,a0[2]+f.z],sub(rot(yq,pv),rot(fq,pv))),h=add(X.Hips,rot(G.Hips,off(T))),l=.993*(hypot(...sub(J[S],J[T]))+hypot(...sub(J[F],J[S]))),v=sub(at,h);feet[s]={f,yq,fq,at};if(f.y<.004)d=min(d,at[1]+sqrt(max(0,l*l-v[0]*v[0]-v[2]*v[2]))-h[1])}
  X.Hips=add(X.Hips,[0,d,0])}
 for(const[b,k]of[['Spine','spine'],['Chest','chest'],['Neck','neck'],['Head','head']])put(b,quat(p?.[k]||[0,0,0]));
 for(const s of g?.side=='L'?'LR':'RL'){const m=s=='L'?1:-1,U='UpperArm'+s,F='Forearm'+s,H='Hand'+s,mir=v=>[v[0]*m,v[1],v[2]],a=p&&{...REST_ARM,...(p.arm?.[s]||{})},eu=v=>quat([v[0],v[1]*m,v[2]*m]);
  if(!p){for(const b of['Shoulder','UpperArm','Forearm','Hand'])put(b+s,I);fingers(put,J,s,g?.side==s?gripShape(J,s,c,g):'natural',c);/* at rest the handle lies across the fist and the weapon leans forward: upright, its guard would stand inside the wrist */put('Weapon'+s,g?.side==s?arc([0,1,0],aim(nrm([0,1,g.kind=='arco'?0:/estoque|espada_corta/.test(g.type)?/* wide guard close to the fist */2.6:LEAN]),J['Weapon'+s][1]-.012,g)):I)}else{
   const d0=nrm(sub(J[F],J[U])),e0=nrm(sub(J[H],J[F])),n0=nrm(cross(d0,[0,0,1])),f0=nrm(cross(e0,[0,0,1])),C=G.Chest,la=hypot(...sub(J[F],J[U])),lb=hypot(...sub(J[H],J[F]));
   const target=a.waist?add(X.Hips,rot(G.Hips,mir([c.hip+a.waist[0],a.waist[1]+.045,a.waist[2]]))):a.chest?add(X.Chest,rot(C,[m*a.chest[0],J['Shoulder'+s][1]-J.Chest[1]+a.chest[1],c.bust+a.chest[2]])):a.to?add(add(X.Chest,rot(C,[0,J[U][1]-J.Chest[1],0])),mul(mir(a.to),la+lb)):a.chin?add(X.Head,rot(G.Head,[m*a.chin[0],a.chin[1],c.face+a.chin[2]])):null;
   const armed=g?.side==s,second=!armed&&W&&W.two&&g.shield!=s&&!W.gone,at=(v)=>add(add(X.Chest,rot(C,[0,J[U][1]-J.Chest[1],0])),mul(v,la+lb));let hq=null,wq=null;
   const upY=armed&&W?ss(-.2,1.1,W.at[1])*1.4-.6:second?-.3:target?0:nrm(a.up)[1];put('Shoulder'+s,quat([0,0,m*((p.lift||0)+.42*ss(-.55,1,upY))]));X[U]=add(X['Shoulder'+s],rot(G['Shoulder'+s],off(U)));
   let u,f,n;if(target)[u,f,n]=ik(X[U],target,la,lb,rot(C,mir(a.pole)));else{const w=max(0,(c.hip+.034+max(0,m*(h.p?.[0]||0))*1.3-abs(J[U][0]))/.22-.26)*sat(-nrm(a.up)[1]);u=rot(C,nrm(mir([a.up[0]+w,a.up[1],a.up[2]])));f=rot(C,nrm(mir([a.fore[0]+w*.7,a.fore[1],a.fore[2]])));n=add(cross(u,f),mul(cross(u,rot(C,[0,0,1])),.35))}n=nrm(n);
   if(armed){const[d0_,e_]=W?[W.d,W.e]:[(k=>/Correr/.test(g.clip)?k.run:k.d)(CARRY[g.kind]).map((v,i)=>i?v:v*m),(v=>/ballesta|fusil|pistola/.test(g.kind)?v:v&&[v[0]*m,v[1],v[2]])(CARRY[g.kind].e)],e=e_||[m*.2,0,1];let P=W?add(at(W.at),p.shift||[0,0,0]):add(add(X[U],mul(u,la)),mul(f,lb)),D=d0_;if(W?.plant){/* tip on the floor; a long blade leans away */const y=min(g.up,.60),k=y/g.up;P[1]=y+.012;D=[0,-k,sqrt(1-k*k)]}
     if(W?.rest)P[1]=min(P[1]+.14,max(P[1]-.14,g.down+.013));
     const d=aim(nrm(D),max(.02,P[1]-.012),g);wq=frame([0,1,0],[m,0,0],d,W&&!W.edge&&!e_?[m*.2,0,1]:e);
     if(W&&W.two&&g.kind!='arco'&&g.shield!=(m>0?'R':'L')&&!(W.off>.5)&&!W.plant){// bring the weapon closer when the other hand could not reach its place on the handle
      const U2='UpperArm'+(m>0?'R':'L'),S2=add(X.Chest,rot(C,sub(J[U2],J.Chest))),R=(la+lb)*.97;for(let k=0;k<6;k++){const q=add(P,mul(d,slide(S2,P,d,(g.off||0)*g.cm,R))),v=sub(S2,q),l=hypot(...v);if(l<=R)break;P=add(P,mul(v,(l-R)/l*1.02))}}
     for(let k=0;k<(W?4:1);k++){hq=p.hq?.[s]||grasp(f,wq,g,m,J,s,W?.edge||g.s);if(!W)break;[u,f,n]=ik(X[U],sub(P,rot(hq,sub(J['Weapon'+s],J[H]))),la,lb,mix([m*.70,-.05,-1],mix([m*.55,-1,-.30],[m*.9,-.25,-.35],ss(-.35,.45,W.at[1])),max(ss(.0,.75,W.at[2]),ss(-.2,.3,W.at[1]))));n=nrm(n)}}
   if(second){const w=g.side,o=w=='L'?1:-1,wQ=G['Weapon'+w],bow=g.kind=='arco',to=add(X['Weapon'+w],rot(wQ,bow?[-o*(g.brace+(W.pull||0)*g.pull)*g.cm,g.rise||0,0]:[0,slide(X[U],X['Weapon'+w],rot(wQ,[0,1,0]),(g.off||0)*g.cm,(la+lb)*.985+.5*hypot(...sub(J['Fingers'+s],J[H]))),0])),P=W.off?mix(to,at(W.offAt),W.off):to,E=rot(wQ,[o,0,0]);
     for(let k=0;k<4;k++){hq=p.hq?.[s]||grasp(f,wQ,{...g,axis:0},m,J,s,bow,o);[u,f,n]=ik(X[U],sub(P,rot(hq,sub(J['Weapon'+s],J[H]))),la,lb,bow?mix(add(mul(E,-1),[m*.35,.12,0]),[m*1,-.35,-.1],W.off||0):[m*1,-.62,.10]);n=nrm(n)}if(!bow&&!W.off)miss=sub(add(add(add(X[U],mul(u,la)),mul(f,lb)),rot(hq,sub(J['Weapon'+s],J[H]))),P)}
   glob(U,frame(d0,n0,u,n));glob(F,qm(ax(f,m*(a.tw||0)*.45),frame(e0,f0,f,n)));put(H,qm(ax(e0,m*(a.tw||0)*.55),eu(a.hand||[0,0,0])));if(hq&&second&&W.off&&!p.hq)hq=slerp(hq,frame(e0,f0,f,n),ss(0,.8,W.off));if(!hq&&a.palm)hq=frame(nrm(sub(J['Fingers'+s],J[H])),[0,0,1],rot(C,nrm(mir(a.palm[0]))),rot(C,nrm(mir(a.palm[1]))));if(hq){// half of the wrist's turn is taken by the forearm
    const q=qm(qi(G[F]),hq),v=dot(q,e0),t0=2*Math.atan2(v,q[3]),t=t0>PI?t0-TAU:t0<-PI?t0+TAU:t0;glob(F,qm(G[F],ax(e0,t*.55*(/* standing still, a hard turn is shared too, or the wrist would be wrung */c.mano&&/Posar|Espera/.test(g?.clip)?1:1-ss(2.3,3.1,abs(t))))));glob(H,hq)}
   const hs=g&&(armed||g.shield==s)?1:second?1-(W.off||0):p.fist?1:0;{const sn=a.shape||p.shape||'natural',own=shapeOf(c.web&&/^(natural|suelto)$/.test(sn)?'palmeada':sn,c),grip=p.fist&&!(armed||second||g?.shield==s)?shapeOf('puno',c):gripShape(J,s,c,armed||second?g:null);fingers(put,J,s,hs>=1?grip:hs<=0?own:mix(grip.length>15?full(own):own,grip,hs),c)}
   if(armed){const b='Weapon'+s;X[b]=add(X[H],rot(G[H],sub(J[b],J[H])));const d=rot(wq,[0,1,0]),z=aim(d,max(.02,X[b][1]-.012),g);let q=z==d?wq:qm(arc(d,z),wq);if(W?.gone){const o=W.gone;if(o.spin)q=qm(ax([1,0,0],o.spin*TAU),q);mv[b]={p:rot(qi(G[H]),[0,o.y,o.z]),s:o.s}}glob(b,q);
    if(g.kind=='arco'){mv.Gear1={p:[-m*(W?.pull||0)*g.pull*g.cm,0,0]};mv.Gear2={p:[m*(W?.fly||0),0,0],s:W?.show??0}}else if(g.fwd){mv.Gear1={p:[0,(W?.cock||0)*g.fwd*g.cm,0]};mv.Gear2={p:[0,W?.fly||0,0],s:W?.show??1}}else if(g.kind=='cerbatana')mv.Gear2={p:[0,W?.fly||0,0],s:W?.show??0}}else put('Weapon'+s,I)}}
 for(const s of'LR'){const m=s=='L'?1:-1,T='Thigh'+s,S='Shin'+s,F='Foot'+s,O='Toes'+s;if(!p){for(const b of[T,S,F,O])put(b,I);continue}
  const{f,yq,fq,at}=feet[s];X[T]=add(X.Hips,rot(G.Hips,off(T)));
  const d0=nrm(sub(J[S],J[T])),e0=nrm(sub(J[F],J[S])),n0=nrm(cross(d0,[0,0,-1])),k0=nrm(cross(e0,[0,0,-1])),[u,g,n]=ik(X[T],at,hypot(...sub(J[S],J[T])),hypot(...sub(J[F],J[S])),rot(yq,[0,0,1]));
  glob(T,frame(d0,n0,u,n));glob(S,frame(e0,k0,g,n));glob(F,fq);put(O,ax([1,0,0],f.pitch<0?f.pitch*f.toe*.85:0))}
 for(let i=1;i<5;i++)Q['Gear'+i]=I;helpers(Q,G,X,mv,J,c,{qm,rot,ax,slerp,add,go:p?.go});
 return{Q,G,X,mv,lash:W?.lash,miss}}
// hair, back of a cape and pendants: a weight on a string under each pivot. stiff pulls to the modelled shape, wind comes from travelling
const SOFT={Pendant:[.16,34,3.6],HairBack:[.15,60,7],HairTip:[.16,30,5],HairL:[.15,75,8],HairR:[.15,75,8]};
const yawOf=q=>{const l=hypot(q[1],q[3])||1;return[0,q[1]/l,0,q[3]/l]};
// points of legs (and arms) that cloth has to clear, with their thickness
const LIMB=[['Thigh','Shin',[.3,.6,.85,1],[1,.94,.8,.72]],['Shin','Foot',[.3,.65,1],[.74,.66,.5]],['Foot','Toes',[.6,1.35],[.44,.36]]],ARMS=[['UpperArm','Forearm',[.6,1],[.55,.5]],['Forearm','Hand',[.5,1,1.4],[.45,.42,.42]]];
// `m` is what the legs of this figure really measure, muscle and trousers included
const limbs=(f,sides,L,r,m)=>{const o=[];for(const s of sides)L.forEach(([a,b,t,k],j)=>{const p=f.X[a+s],q=f.X[b+s];t.forEach((u,i)=>o.push([...mix(p,q,u),Math.max(r*k[i]+.02,(m?.[j]?.[i]||0)+.013)]))});return o};
export const measureLegs=(parts,J)=>LIMB.slice(0,2).map(([a,b,t],j)=>t.map(u=>{let r=0;const A=J[a+'L'],B=J[b+'L'],v=sub(B,A),l=dot(v,v);for(const p of parts){if(/^(Arma|Escudo|Cola|Ala )/.test(p.name)||p.name!='Cuerpo'&&p.W.some(w=>w.SkirtF||w.CapeLow))continue;/* the body itself always counts: a few of its points may hang with the skirt */p.P.forEach((q,i)=>{const w=p.W[i];if((w.ThighL||0)+(w.ShinL||0)+(w.HipL||0)*.5+(w.KneeL||0)<.7)return;const d=sub(q,A),s=dot(d,v)/l;if(Math.abs(s-u)>.16||q[2]-A[2]-v[2]*s<-.01)return;r=Math.max(r,hypot(...sub(d,mul(v,s))))})}return min(r,.17)}));
// how far out (along n) the first and second joint of a column must be so the cloth between passes outside every point
const reach=(P,A,B,n,pts,up=.03)=>{const h=v=>dot(v,n),p0=h(P),ext=(top,t0,y0,y1,lo)=>{let m=-9;for(const q of pts){if(q[1]>y0+up||q[1]<y1-.10)continue;const s=min(1,max(lo,(y0-q[1])/max(.02,y0-y1)));m=max(m,t0+(q[0]*n[0]+q[2]*n[2]+q[3]-t0)/s)}return m};
 const a=ext(P,p0,P[1],A[1],.38),b=ext(A,max(h(A),a),A[1],B[1],.34);return[a,b]};
// chains with two moving links. Each frame gives pivot, where both joints would hang, and how far out they must stay
// a child's skirt follows the thighs under it: loose while they hang, close to them as they rise; on a seat it wraps both like a sleeve and closes at the knees
const raise=(f,J,a,b)=>{const y=qi(yawOf(f.G.Hips)),d=rot(y,sub(f.X[b],f.X[a])),d0=sub(J[b],J[a]);return Math.atan2(d[2],-d[1])-Math.atan2(d0[2],-d0[1])};
// 0 standing or walking .. 1 sitting down; one knee held high counts for the cloth on its own side
const seated=(f,J,name,still)=>{const L=raise(f,J,'ThighL','ShinL'),R=raise(f,J,'ThighR','ShinR'),e=name.at(-1);return max(ss(.7,1.2,min(L,R)),still&&/F/.test(name.slice(5))?ss(.8,1.3,name=='SkirtF'?max(L,R):e=='L'?L:R):0)};
const lapped=(f,J,q,n0,c,big)=>{const y=yawOf(f.G.Hips),iy=qi(y),dir=s=>{const d=rot(iy,sub(f.X['Shin'+s],f.X['Thigh'+s])),d0=sub(J['Shin'+s],J['Thigh'+s]);return Math.atan2(d[2],-d[1])-Math.atan2(d0[2],-d0[1])},L=dir('L'),R=dir('R'),own=q.name.at(-1)=='L'?L:q.name.at(-1)=='R'&&q.name!='SkirtR'?R:null,hi=max(L,R),lo=min(L,R),up=n0[2],seat=ss(1.05,1.4,lo),
 a=up>.3?max(0,own==null?hi:lerp(own,hi,.45)):up<-.3?(v=>v>0?v*(big?.1:lerp(.12,1,seat)):v*.9)(own==null?lo:lerp(own,lo,.5)):lerp(.5*(L+R),own,.6)*lerp(.6,1,seat),
 tilt=qm(y,ax([1,0,0],-a)),n=rot(tilt,n0),H=mul(add(f.X.ThighL,f.X.ThighR),.5),P=add(f.X.Hips,rot(f.G.Hips,sub(J[q.mid],J.Hips))),r=max(c.thigh||.04,...(c.limb?.[0]||[]))+.016,A=rot(tilt,q.oa),B=rot(tilt,q.ob),
 long=big||c.lapLong,want=big&&up>-.3?/* outside both thighs and knees, wherever they point */max(...limbs(f,'LR',LIMB.slice(0,1),c.thigh||.052,c.limb).map(p=>dot(sub(p,H),n)+p[3]))+(up>.9?-.008:.006):up>.9?r-.008:up>.3?r+.013:up<-.3?r+.034+.034*seat+(big?.04+.05*ss(1.35,1.9,lo):0):r+abs(J.ThighL[0]),free=want+(1-seat)*(up>.3?.034:.024)-dot(sub(P,H),n)-dot(A,n),need=(long?free:max(0,free))*(long?ss(.25,1.35,abs(a)):1),e=add(P,add(A,mul(n,need)));if(big){/* past the knee it falls with the shin */const T=s=>raise(f,J,'Shin'+s,'Foot'+s),b=own==null?max(T('L'),T('R')):T(q.name.at(-1)),k=up<-.3?a:min(a,max(b,0)+.12);return{q:tilt,A:e,B:add(e,rot(qm(y,ax([1,0,0],-k)),q.ob))}}
 return{P,q:tilt,n,A:e,B:add(e,B),za:null,zb:null,pts:0}};
// the points of the cloth that hang from each half of a column, from its joint. Only the lowest and the farthest out matter
const hemOf=(ch,q)=>[q.mid,q.low].map(b=>{const J=ch.joints[b],L=[];for(const p of ch.parts||[])p.W.forEach((w,i)=>{if((w[b]||0)>.45){const v=sub(p.P[i],J);/* where the wings of a cape share a point they hold it up as well */v.up=/^Cape/.test(b)?(1-w[b])*.035:0;/* a hem that follows the hips in part sinks with them in part */v.h=w.Hips||0;v.o=sub(p.P[i],ch.joints.Hips);L.push(v)}});return L.sort((a,c)=>a[1]-c[1]).slice(0,40)});
function chains(ch,fr,C,c){const J=ch.joints,N=fr.length,open=ch.openFront,thick=c.thigh||.052,rest=solve(null,J,c,null),K=[];
 const legs0=limbs(rest,'LR',LIMB,thick,c.limb),make=(name,up,mid,low,tip,frame,k)=>{const P=J[mid],A=J[low],B=J[tip],oa=sub(A,P),ob=sub(B,A);K.push({name,up,mid,low,tip,oa,ob,la:hypot(...oa),lb:hypot(...ob),frame,...k})};
 for(const b in COLS){const m=b.at(-1)=='R'?-1:1,an=(open&&b.length>6&&b[5]=='F'?70:abs(COLS[b]))*PI/180,n=[m*sin(an),0,cos(an)];make(b,'Hips',b,b+'Low','~'+b,f=>{const y=yawOf(f.G.Hips);return{P:add(f.X.Hips,rot(f.G.Hips,sub(J[b],J.Hips))),q:slerp(y,f.G.Hips,.35),n:rot(y,n),pts:open&&b=='SkirtF'?[]:limbs(f,'LR',LIMB,thick,c.limb)}},{k:[34,20],d:[5.2,4],wind:[.5,1.1],set:'S'})}
 for(const s of'LR'){const m=s=='L'?1:-1,b='Cape'+s;make(b,b,b+'Mid',b+'Low','~'+b,f=>{const w=wing(f,J,s),y=qm(yawOf(f.G.Chest),ax([0,1,0],m*w.fold*.9)),G=qm(f.G.Chest,w.q),n=rot(y,mix([m*.78,0,-.62],[m,0,-.1],w.fold));f.Q[b]=w.q;f.G[b]=G;f.X[b]=add(f.X.Chest,rot(f.G.Chest,sub(J[b],J.Chest)));
   return{P:add(f.X[b],rot(G,sub(J[b+'Mid'],J[b]))),q:y,n,pts:[...limbs(f,'LR',LIMB,thick,c.limb),...(w.fold<.3?limbs(f,s,ARMS,thick*.8):[])]}},{k:[24,15],d:[4.4,3.6],wind:[.9,1.6],set:'C'})}
 make('Cape','Chest','Cape','CapeLow','~Cape',f=>{const y=yawOf(f.G.Chest);return{P:add(f.X.Chest,rot(f.G.Chest,sub(J.Cape,J.Chest))),q:slerp(y,f.G.Chest,.4),n:rot(y,[0,0,-1]),pts:limbs(f,'LR',LIMB,thick,c.limb)}},{k:[24,15],d:[4.4,3.6],wind:[.9,1.6],set:'C'});
 for(const q of K){const r0=q.frame({...rest,Q:{},G:{...rest.G},X:{...rest.X}}),A=add(r0.P,q.oa),B=add(A,q.ob),z=reach(r0.P,A,B,r0.n,r0.pts);{const k=q.set=='S'?/* a skirt gives way less, or a calf thrown back comes through */.2:.55;q.z0=z;q.slack=[max(0,z[0]-dot(A,r0.n))*k,max(0,z[1]-dot(B,r0.n))*k]}
    q.F=fr.map(f=>{const o=q.frame(f),A=add(o.P,rot(o.q,q.oa)),B=add(A,rot(o.q,q.ob)),z=reach(o.P,A,B,o.n,o.pts,q.set=='S'?.14:.03);if(q.set=='S'){/* what the lower half cannot reach alone, the upper half starts */const e=z[1]-max(z[0],dot(A,o.n))-.80*q.lb;if(e>0)z[0]=max(z[0],dot(A,o.n))+min(e,.5*q.la)}/* a knee far out stretches the skirt over it: no slack there, and a little air */const far=i=>q.set=='S'?ss(.05,.15,z[i]-q.z0[i]):0,ease=i=>z[i]-q.slack[i]*(1-far(i))+(q.name=='SkirtF'&&i?.055:.028)*far(i);return{...o,A,B,za:ease(0),zb:ease(1),pts:0}});if(ch.kid&&(C.lap||c.lapLong)&&q.set=='S'){q.wind=C.lap?[0,0]:[2.5,4];q.k=[520,260];q.d=[34,22];const an=abs(COLS[q.name])*PI/180,m=q.name.at(-1)=='R'?-1:1;q.F=fr.map(f=>lapped(f,J,q,[m*sin(an),0,cos(an)],c))}q.st=null}
 /* a grown-up's skirt swings free on the move, but on a seat it lies down along the thighs and falls from the knees */
 if(!ch.kid&&!open)for(const q of K)if(q.set=='S'){const an=abs(COLS[q.name])*PI/180,m=q.name.at(-1)=='R'?-1:1,n0=[m*sin(an),0,cos(an)];q.F=q.F.map((o,i)=>{const s=seated(fr[i],J,q.name,!C.go&&!C.durOf);if(s<.001)return o;const l=lapped(fr[i],J,q,n0,c,1),t=(a,b)=>s>.98?null:lerp(a,dot(b,o.n),s);/* between parted knees the cloth falls short of them */const d=q.name=='SkirtF'?mul(nrm(sub(l.A,o.P)),-(c.hemLong?0:.05)*s):/^SkirtB/.test(q.name)?/* and behind it leaves room for a deep seat */mul(o.n,.045*ss(1.35,1.9,min(raise(fr[i],J,'ThighL','ShinL'),raise(fr[i],J,'ThighR','ShinR')))):[0,0,0];if(SLIDE.includes(q.name))(fr[i].mv??={})[q.name]={p:rot(qi(fr[i].G.Hips),d)};
   const A=add(l.A,d),B=add(l.B,d);return{...o,P:add(o.P,d),q:slerp(o.q,l.q,s),A:mix(o.A,A,s),B:mix(o.B,B,s),za:t(o.za,A),zb:t(o.zb,B)}})}
 return K}
// a cape wing: lifts a little with the arm, then opens and falls behind it once the elbow leaves the side
function wing(f,J,s){const m=s=='L'?1:-1,iq=qi(f.G.Chest),v=nrm(rot(iq,sub(f.X['Forearm'+s],f.X['UpperArm'+s]))),v0=nrm(sub(J['Forearm'+s],J['UpperArm'+s])),el=Math.acos(max(-1,min(1,-v[1])))-Math.acos(-v0[1])*.6,la=hypot(...sub(J['Forearm'+s],J['UpperArm'+s])),h=(f.X['Hand'+s][1]-f.X['UpperArm'+s][1])/la,fold=max(ss(.42,.95,el),ss(-.55,.15,h)),lift=min(.16,max(0,el)*.4)*(1-fold);
 // an elbow going back carries the cloth with it
 const back=min(1.1,max(0,Math.atan2(-v[2],max(.2,-v[1]))-.12))*(1-fold);
 return{fold,q:qm(qm(ax([0,1,0],m*1.32*fold),ax([1,0,0],back)),ax([0,0,1],m*(lift-.34*fold)))}}
// chain, lash or sling: weights on a line from the end of the handle, simulated with the same frames so it loops
function rope(g,fr,dur,J){const N=fr.length,L=g.links.slice(1).map((v,i)=>v-g.links[i]),n=L.length,w='Weapon'+g.side,sb=max(3,Math.ceil(dur/N*240)),dt=dur/N/sb,turns=max(3,Math.ceil(4/dur)),G=5.8,R=g.kind=='mangual'?.066:.018;
 const root=f=>({p:add(f.X[w],rot(f.G[w],[0,g.links[0],0])),d:rot(f.G[w],[0,1,0]),h:f.X.Hips,c:f.lash||0}),A=fr.map(root);let x=[],o=[];{let p=A[0].p;for(const l of L){p=add(p,[0,-l,0]);x.push(p);o.push(p)}}const rec=[[],[]];
 for(let i=0;i<=N*turns;i++){const a=A[(i+N-1)%N],b=A[i%N];for(let j=1;j<=sb;j++){const k=j/sb,p0=mix(a.p,b.p,k),d=nrm(mix(a.d,b.d,k)),h=mix(a.h,b.h,k),damp=Math.exp(-(g.soft?1.1:1.6)*dt);
   const y=x.map((p,q)=>{const v=mul(sub(p,o[q]),damp);const s=hypot(...v)/dt;return add(add(p,s>16?mul(v,16/s):v),[0,-G*dt*dt,0])});o=x;x=y;
   if(g.kind=='latigo'){x[0]=mix(x[0],add(p0,mul(d,L[0])),1-Math.exp(-22*dt))}
   // a lash that is being thrown follows the handle, each link a little later than the one before
   const c=lerp(a.c,b.c,k);if(c>.01){let l=0;for(let q=0;q<n;q++){l+=L[q];x[q]=mix(x[q],add(p0,mul(d,l)),1-Math.exp(-c*55/(1+q*(g.kind=='latigo'?.5:0))*dt))}}
   for(let it=0;it<10;it++){for(let q=0;q<n;q++){const c=q?x[q-1]:p0,v=sub(x[q],c),l=hypot(...v)||1e-6,e=(l-L[q])/l;if(q){x[q-1]=add(x[q-1],mul(v,e*.5));x[q]=sub(x[q],mul(v,e*.5))}else x[q]=sub(x[q],mul(v,e))}
    for(let q=0;q<n;q++){let[X_,Y,Z]=x[q];if(Y<R){Y=R;o[q]=mix(o[q],[X_,Y,Z],.25)}const dx=X_-h[0],dz=Z-h[2],l=hypot(dx,dz)||1e-6,r=Y<.84?.105+R:0;if(l<r){X_=h[0]+dx/l*r;Z=h[2]+dz/l*r}x[q]=[X_,Y,Z]}}
   // last pass from the handle out, so links keep their length
   for(let q=0;q<n;q++){const c=q?x[q-1]:p0;let e=nrm(sub(x[q],c));const y=(R-c[1])/L[q];if(e[1]<y&&y<1){const k=sqrt((1-y*y)/max(1e-6,1-e[1]*e[1]));e=[e[0]*k,y,e[2]*k]}x[q]=add(c,mul(e,L[q]))}}
  if(i>N*(turns-1))rec[1][i%N]=x.map(p=>[...p]);else if(i>N*(turns-2))rec[0][i%N]=x.map(p=>[...p])}
 // the last fifth leans on the previous turn, whose end meets this turn's start
 fr.forEach((f,i)=>{const P=rec[1][i].map((p,q)=>mix(p,rec[0][i][q],i?ss(.7,1,i/N):1));let c=A[i].p,g0=f.G[w];for(let q=0;q<4;q++){const b='Gear'+(q+1);if(q>=n){f.Q[b]=[0,0,0,1];continue}const d=nrm(sub(P[q],c)),q1=qm(arc(rot(g0,[0,1,0]),d),g0);f.Q[b]=qm(qi(g0),q1);g0=q1;c=add(c,mul(d,L[q]))}});
 for(let q=0;q<n;q++){const b='Gear'+(q+1),z=calm(fr.map(f=>f.Q[b]),1.2);fr.forEach((f,i)=>f.Q[b]=z[i])}
 // and no link ends below the floor
 fr.forEach((f,i)=>{let c=A[i].p,g0=f.G[w];for(let q=0;q<n;q++){const b='Gear'+(q+1);let G1=qm(g0,f.Q[b]),d=rot(G1,[0,1,0]);const y=min(.98,(R-c[1])/L[q]);if(d[1]<y){const k=sqrt((1-y*y)/max(1e-6,1-d[1]*d[1])),e=[d[0]*k,y,d[2]*k];G1=qm(arc(d,e),G1);d=e;f.Q[b]=qm(qi(g0),G1)}g0=G1;c=add(c,mul(d,L[q]))}})}
const cache=new WeakMap();
// spread any turn faster than `lim` per frame over its neighbours; the rest of the motion stays as it was. The list is a loop
function calm(q,lim){const n=q.length,dt=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0);q=q.map(v=>[...v]);for(let i=1;i<n;i++)if(dt(q[i],q[i-1])<0)q[i]=q[i].map(v=>-v);
 // signs stay continuous along the list, so half turns always spread the same way round; the seam may close with the opposite sign
 const z=dt(q[n-1],q[0])<0?-1:1,at=(o,i)=>i<0?o[i+n].map(v=>v*z):i>=n?o[i-n].map(v=>v*z):o[i];
 for(let it=0;it<160;it++){const hot=new Set();for(let i=0;i<n;i++)if(2*Math.acos(max(-1,min(1,dt(q[i],at(q,i+1)))))>lim)for(let k=-1;k<3;k++)hot.add((i+k+n)%n);if(!hot.size)break;const o=[...q];for(const i of hot){const a=at(o,i-1),b=at(o,i+1);q[i]=nrm4(o[i].map((v,j)=>v*2+a[j]+b[j]))}}return q}
const nrm4=v=>{const l=hypot(...v)||1;return v.map(x=>x/l)};
/* the tail was moved by hand: only what is on show is worked out again */export const rebake=(ch,name)=>{cache.delete(ch);return bake(ch,name)};
export function bake(ch,name){let m=cache.get(ch);if(!m)cache.set(ch,m={});if(m[name])return m[name];
 const C=CLIPS[name],J=ch.joints,c=ch.shape||{sway:1,hip:.09,bust:.08,face:.08},gr=ch.grip&&{...ch.grip,clip:name},dur=C.durOf?C.durOf(gr,c):C.dur*(C.slow&&c.gait?(name=='Correr'?1+(c.gait[C.slow]-1)*.5:c.gait[C.slow]):1),/* blows are fast: 80 frames a second keep them round; a tail needs 24 */N=C.durOf?Math.ceil(dur*80):(ch.tail||ch.wing)&&C.f?max(C.n,Math.ceil(dur*(ch.wing?.fae?48:24))):C.n,ps=[],short=(J.ThighL[1]-J.FootL[1])/(C.go?STRIDE:LUNGE),fr=Array.from({length:N},(_,i)=>{let p=C.f&&C.f(i/N,c,gr);if(p?.wield&&gr?.side=='L')p=mirror(p,gr.kind);if(p&&short<1&&(C.durOf||C.go))p=shortLegs(p,short,C.go);if(p&&(C.go||C.durOf))/* a kick is no seat */p={...p,go:1};return(ps[i]=p,solve(p,J,c,gr))}),I=[0,0,0,1],go=C.go||0;
 if((gr?.side||C.durOf)&&C.f){// the hands change their grip little by little, never from one frame to the next
  if(ps[0]?.wield){const h={};for(const s of'LR')h[s]=calm(fr.map(f=>f.G['Hand'+s]),.42);let sh=fr.map(()=>[0,0,0]);for(let k=0;k<4;k++){for(let i=0;i<N;i++)fr[i]=solve({...ps[i],shift:sh[i],hq:{L:h.L[i],R:h.R[i]}},J,c,gr);if(k==3||!fr.some(f=>f.miss&&hypot(...f.miss)>.004))break;/* the weapon comes to the hand that falls short */sh=sh.map((v,i)=>fr[i].miss?add(v,mul(fr[i].miss,1.05)):v)}}
  for(const s of'LR')for(const b of['Shoulder','UpperArm','Forearm','Hand','Weapon',...HANDBONES,'Thumb']){const n=b+s,q=calm(fr.map(f=>f.Q[n]),.55);fr.forEach((f,i)=>f.Q[n]=q[i])}
  for(const f of fr)for(const b of BONES){const P=parentOf(ch,b);if(!P||!f.Q[b]||!f.G[P]||/Gear/.test(b))continue;f.G[b]=qm(f.G[P],f.Q[b]);f.X[b]=add(f.X[P],rot(f.G[P],sub(J[b],J[P])))}}
 if(gr?.links&&C.f)rope(gr,fr,dur,J);
 if(!C.f)for(const b of CLOTH)fr[0].Q[b]=I;else{
  const sub_=max(2,Math.ceil(dur/N*110)),dt=dur/N/sub_,st={},turns=max(2,Math.ceil(2.6/dur)),used=ch.cloth||new Set(CLOTH),live=CLOTH.filter(b=>SOFT[b]&&used.has(b)),K=chains({...ch},fr,C,c).filter(q=>used.has(q.mid));for(const b of CLOTH)if(!used.has(b))for(const f of fr)f.Q[b]=I;
  const cyc=max(1,Math.round(dur*.45)),sets=[...new Set(K.map(q=>q.set))].map(s=>K.filter(q=>q.set==s));
  for(let i=0;i<=N*turns;i++){const f=fr[i%N];
   for(const b of live){const[L,k,d]=SOFT[b],P=PARENT[b],pv=add(f.X[P],rot(f.G[P],sub(J[b],J[P]))),o=st[b]||{x:add(pv,[0,-L,0]),v:[0,0,0],p:pv,r:[0,-1,0]},r=rot(P=='HairBack'?slerp(f.G[P],f.G.Chest,.5):f.G[P],[0,-1,0]),rest=nrm(add(mul(r,.55),[0,-.45,0]));
    for(let j=1;j<=sub_;j++){const q=j/sub_,p=mix(o.p,pv,q),w=mix(o.r,rest,q),to=add(p,mul(w,L));o.v=add(mul(o.v,Math.exp(-d*dt)),mul(add(mul(sub(to,o.x),k),[0,-2.2,b=='Pendant'?0:-go*.8]),dt));let x=add(o.x,mul(o.v,dt)),u=nrm(sub(x,p));
     // legs push the cape; the back stops hair and cape, the chest stops pendants
     const lim=(lo,hi)=>{const a=Math.atan2(u[2],-u[1]),z=min(hi,max(lo,a));if(z!=a){const h=hypot(u[1],u[2]);u=[u[0],-cos(z)*h,sin(z)*h]}};
     {const a=rot(f.G.Chest,[0,-1,0]),z=Math.atan2(a[2],-a[1]);if(/HairBack|HairTip/.test(b))lim(-1.2,z+.03);else if(b=='Pendant'){lim(z,1.1);u=nrm([min(a[0]+.16,max(a[0]-.16,u[0])),u[1],u[2]])}else lim(z-.03,1.1)}
     const nx=add(p,mul(u,L));o.v=mul(add(mul(o.v,.5),mul(sub(nx,o.x),.5/dt)),1);const sp=hypot(...o.v);if(sp>4)o.v=mul(o.v,4/sp);o.x=nx}
    o.p=pv;o.r=rest;st[b]=o;const u=nrm(sub(o.x,pv)),down=b=='Pendant'?rot(f.G[P],[0,-1,0]):[0,-1,0],q=qm(qi(f.G[P]),b=='Pendant'?qm(arc(down,u),f.G[P]):arc(down,u));f.Q[b]=q;f.G[b]=qm(f.G[P],q);f.X[b]=pv}
   for(const S of sets){for(const q of S)q.st??={a:q.F[0].A,b:q.F[0].B,va:[0,0,0],vb:[0,0,0],F:q.F[0]};
    for(let j=1;j<=sub_;j++){const t=j/sub_;
     for(const q of S){const o=q.st,F=q.F[i%N],E=o.F,P=mix(E.P,F.P,t),ta=mix(E.A,F.A,t),tb=mix(E.B,F.B,t),n=F.n,za=F.za==null?null:lerp(E.za,F.za,t),zb=F.zb==null?null:lerp(E.zb,F.zb,t),ph=TAU*cyc*(i+t)/N+q.oa[0]*9+q.oa[2]*5,fl=.05*sin(ph)+.03*sin(2*ph+1),
       go1=(x,v,to,k,d,w)=>{v=add(mul(v,Math.exp(-d*dt)),mul(add(mul(sub(to,x),k),add([0,0,-go*w],mul(n,fl*w))),dt));return[add(x,mul(v,dt)),v]},
       fit=(o0,x,z,L)=>{if(z==null)return add(o0,mul(nrm(sub(x,o0)),L));let e=dot(sub(x,o0),n),need=min((q.set=='S'?.985:.88)*L,z-dot(o0,n));if(e<need)x=add(x,mul(n,need-e));let d=sub(x,o0),g=dot(d,n),r=sub(d,mul(n,g)),lr;{const w=max(-r[1],.5*hypot(...r),1e-4),h=hypot(r[0],r[2])||1,s=min(1,.45*w/h);r=[r[0]*s,-w,r[2]*s];if(q.set=='S')d=add(mul(n,g),r)}lr=hypot(...r)||1;if(g>=need-1e-6&&g>0&&need>0){const k=sqrt(max(1e-6,L*L-need*need));if(hypot(...d)!=L){const s=L/hypot(...d);if(g*s>=need)return add(o0,mul(d,s));return add(o0,add(mul(n,need),mul(r,k/lr)))}}return add(o0,mul(nrm(d),L))};
      let[a,va]=go1(o.a,o.va,ta,q.k[0],q.d[0],q.wind[0]);const a1=fit(P,a,za,q.la);
      let[b,vb]=go1(o.b,o.vb,add(tb,mul(sub(a1,ta),q.set=='S'?.97:.85)),q.k[1],q.d[1],q.wind[1]);const b1=fit(a1,b,zb,q.lb);
      const cap=v=>{const s=hypot(...v);return s>3?mul(v,3/s):v};o.va=cap(add(mul(va,.4),mul(sub(a1,o.a),.6/dt)));o.vb=cap(add(mul(vb,.4),mul(sub(b1,o.b),.6/dt)));o.a=a1;o.b=b1;o.ta=ta;o.tb=tb}
     // neighbours share part of their swing, as one piece of cloth would
     if(S.length>1){const oa=S.map(q=>sub(q.st.a,q.st.ta)),ob=S.map(q=>sub(q.st.b,q.st.tb)),k=1-Math.exp(-5*dt),L=S.length;S.forEach((q,x)=>{const l=(x+L-1)%L,r=(x+1)%L;q.st.va=add(q.st.va,mul(sub(mul(add(oa[l],oa[r]),.5),oa[x]),k*3));q.st.vb=add(q.st.vb,mul(sub(mul(add(ob[l],ob[r]),.5),ob[x]),k*3))})}}
    for(const q of S){const o=q.st,F=q.F[i%N];o.F=F;const G0=f.G[q.up],turn=()=>{const A=qm(arc(nrm(rot(F.q,q.oa)),nrm(sub(o.a,F.P))),F.q);return[A,qm(arc(nrm(rot(A,q.ob)),nrm(sub(o.b,o.a))),A)]};let[Ga,Gb]=turn();
     /* a long hem spreads over the floor, not under it: every point of the cloth counts, not only the joints, and in a deep squat the upper half lies down too */if(!ch.kid){const H=q.hem??=hemOf(ch,q),low=(P,G,L)=>{let m=9;for(const v of L)m=min(m,(P[1]+rot(G,v)[1]+v.up)*(1-v.h)+(v.h?v.h*(f.X.Hips[1]+rot(f.G.Hips,v.o)[1]):0));return m},lay=(p,x,L,up,hi)=>{const d=sub(x,p),y=max(-.98*L,min(max(d[1],hi*L),d[1]+up)),h=hypot(d[0],d[2]),e=h>1e-4?[d[0]/h,d[2]/h]:[F.n[0],F.n[2]],k=sqrt(L*L-y*y);return add(p,[e[0]*k,y,e[1]*k])};
      for(let n=0;n<4;n++){const e=.010-min(o.a[1]-.012,low(F.P,Ga,H[0]));if(e<=.001)break;const a0=o.a;o.a=lay(F.P,o.a,q.la,e,.3);o.b=add(o.a,sub(o.b,a0));[Ga,Gb]=turn()}
      for(let n=0;n<8;n++){const e=.008-min(o.b[1]-.004,low(o.a,Gb,H[1]));if(e<=.001)break;/* the hem lies flat and never turns up: what it still lacks, the upper half gives */if(o.b[1]-o.a[1]<-.03*q.lb)o.b=lay(o.a,o.b,q.lb,e,-.02);else{const a0=o.a;o.a=lay(F.P,o.a,q.la,e,.3);o.b=add(o.a,sub(o.b,a0))}[Ga,Gb]=turn()}}f.Q[q.mid]=qm(qi(G0),Ga);f.G[q.mid]=Ga;f.X[q.mid]=F.P;f.Q[q.low]=qm(qi(Ga),Gb);f.G[q.low]=Gb;f.X[q.low]=o.a}}}}
 if(ch.tail&&C.f){const used=ch.cloth||new Set(),thick=c.thigh||.052,sk=used.has('SkirtB')?Object.keys(COLS).filter(b=>/B|S/.test(b.slice(5))):null;poseTail(ch,fr,name,dur,go,{qm,qi,rot,arc,yawOf,calm,limbs:f=>limbs(f,'LR',LIMB,thick,c.limb),cols:sk&&(f=>{const y=yawOf(f.G.Hips);return sk.map(b=>{const m=b.at(-1)=='R'?-1:1,a=abs(COLS[b])*PI/180,l=b+'Low';return{n:rot(y,[m*sin(a),0,cos(a)]),p:[f.X[b],f.X[l],add(f.X[l],rot(f.G[l],sub(J['~'+b],J[l])))]}})})})}
 if(ch.wing?.fae&&C.f)poseFae(ch,fr,name,dur,{qm,qi,rot,sub,add});else if(ch.wing&&C.f)poseWings(ch,fr,name,dur,{qm,qi,rot,frame,sub,add,calm});
 const q={};for(const b of BONES)q[b]=fr.map(f=>f.Q[b]||I);
 if(ch.ears&&J.EarL){const E=poseEars(ch,moodOf({who:'felinae',mood:ch.tail?.mood||'auto',face:ch.ears.face},name),N,dur);q.EarL=E.EarL;q.EarR=E.EarR}
 // who has a jaw of its own shouts with every blow
 q.Jaw=fr.map((_,i)=>{const a=J.Jaw&&C.durOf?.2*Math.sin(PI*i/N)**2:0;return[Math.sin(a/2),0,0,Math.cos(a/2)]});
 // cloth never snaps: where one frame turns too far from the last, the turn is spread over its neighbours
 if(N>3)for(const b of CLOTH)for(let n=0;n<14;n++){const o=q[b],hot=o.map((a,i)=>{const c=o[(i+1)%N];return abs(a[0]*c[0]+a[1]*c[1]+a[2]*c[2]+a[3]*c[3])<cos(.26)});if(!hot.some(Boolean))break;q[b]=o.map((a,i)=>hot[i]||hot[(i+N-1)%N]?slerp(a,slerp(o[(i+N-1)%N],o[(i+1)%N],.5),.5):a)}
 // waiting and standing ready are quiet: nothing there may flick
 if(/^(Espera con arma|En guardia)$/.test(name))for(const b of CLOTH)q[b]=calm(q[b],.27);
 // parts that slide or vanish: bow string, arrow, a thrown weapon
 const mv={};for(const f of fr)for(const b in f.mv||{})mv[b]??={p:[],s:[]};for(const b in mv)fr.forEach((f,i)=>{mv[b].p[i]=f.mv[b]?.p||[0,0,0];mv[b].s[i]=max(.001,f.mv[b]?.s??1)});
 // room the weapon needs, for whoever frames the picture
 let top=0,wide=0;if(gr?.side)for(const f of fr){const w='Weapon'+gr.side;for(const y of[gr.up,-gr.down]){const t=add(f.X[w],rot(f.G[w],[0,y,0]));top=max(top,t[1]);wide=max(wide,hypot(t[0],t[2]))}}
 if(C.lie){const s=Math.SQRT1_2,h=ch.lie?.h??-Math.min(...ch.parts.flatMap(p=>p.name=='Cabello'?[]:p.P.map(v=>v[2])));q.Hips=q.Hips.map(a=>qm([-s,0,0,s],a));for(const f of fr){const[x,y,z]=f.X.Hips;f.X.Hips=[x,z+h,.55-y]}}
 return m[name]={dur,n:N,q,p:fr.map(f=>f.X.Hips),mv,top,wide}}
// local rotations and hip position at phase t (0-1, loops)
export function sample(B,t){const x=((t%1)+1)%1*B.n,i=Math.floor(x)%B.n,j=(i+1)%B.n,k=x-Math.floor(x),q={};for(const b in B.q)q[b]=slerp(B.q[b][i],B.q[b][j],k);const mv={};for(const b in B.mv){const M=B.mv[b],a=M.s[i],z=M.s[j];mv[b]={p:min(a,z)<.01?M.p[a>z?i:j]:mix(M.p[i],M.p[j],k),s:lerp(a,z,k)}}return{q,p:mix(B.p[i],B.p[j],k),mv}}

// where every bone is at phase t: rotation G and position X in the space of the character
export function world(ch,B,t){const s=sample(B,t),G={},X={},J=ch.joints;for(const b of BONES){const P=parentOf(ch,b),j=J[b];if(!j)continue;if(!P){G[b]=s.q[b];X[b]=s.p;continue}G[b]=qm(G[P],s.q[b]);X[b]=add(X[P],rot(G[P],(HELPUP[b]||SLIDE.includes(b))&&s.mv[b]?add(sub(j,J[P]),s.mv[b].p):sub(j,J[P])))}return{G,X}}
export const turnBy=rot;
