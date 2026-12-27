// gait.js — how a body moves: the same walk, run and rest, each with its own weight, width, swing and posture.
// Numbers multiply or add to the plain walk, so every style keeps its feet on the floor.
const {sin,cos,PI,max,min,abs}=Math,TAU=2*PI,lerp=(a,b,t)=>a+(b-a)*t;
const BASE={n:'normal',tempo:1,S:1,lift:1,push:1,strike:1,x:0,yaw:0,bob:1,roll:1,turn:1,twist:1,lean:0,chest:0,neck:0,head:0,arm:1,out:0,bend:0,sway:0,rx:0,ryaw:0,rout:0,rfore:0,shift:0,rtempo:1,hand:'natural'};
const st=o=>({...BASE,...o});
export const GAITS={
 normal:st({}),
 ligera:st({n:'ligera',tempo:.96,S:1.02,x:-.006,bob:1.25,roll:1.15,turn:1.1,push:1.12,arm:.85,out:.04,head:-.03,chest:-.02,shift:.008,rout:-.02}),
 elegante:st({n:'elegante',tempo:1.04,S:1.10,x:-.010,bob:.7,roll:.8,turn:.9,twist:.8,arm:.72,out:-.04,lean:-.01,chest:-.05,head:-.02,shift:.006,rout:-.03,ryaw:.05}),
 pasarela:st({n:'pasarela',tempo:1.06,S:1.06,x:-.026,bob:.9,roll:1.55,turn:1.25,twist:1.1,arm:.8,out:.10,lean:-.02,chest:-.05,head:-.02,shift:.020,rx:-.006,ryaw:.10,rout:.04}),
 deportiva:st({n:'deportiva',tempo:.90,S:1.10,bob:1.35,push:1.15,lift:1.2,turn:1.05,twist:1.15,arm:1.25,bend:.28,out:.02,lean:.02,chest:-.02,rx:.010,rout:.02,hand:'suelto'}),
 firme:st({n:'firme',tempo:1.05,S:1.04,x:.012,yaw:.10,bob:.9,roll:.55,turn:.8,twist:1.35,arm:.95,out:.17,bend:.10,lean:-.02,chest:-.08,head:.01,rx:.022,ryaw:.12,rout:.13,rfore:.05,hand:'suelto'}),
 pesada:st({n:'pesada',tempo:1.18,S:.92,lift:.8,x:.026,yaw:.20,bob:1.5,roll:1.1,sway:.016,turn:.8,twist:1.1,arm:.85,out:.17,lean:-.03,chest:-.01,head:.03,push:.85,rx:.028,ryaw:.18,rout:.14,rtempo:1.15}),
 suelta:st({n:'suelta',tempo:1.08,S:.96,lift:.75,yaw:.08,bob:1.05,push:.9,arm:1.05,out:.01,lean:-.04,chest:.17,neck:.08,head:-.17,shift:.016,ryaw:.06,rtempo:1.1}),
 encorvada:st({n:'encorvada',tempo:1.34,S:.62,lift:.55,x:.008,yaw:.14,bob:.7,push:.6,strike:.5,roll:.7,turn:.7,twist:.5,arm:.45,out:.02,bend:.35,lean:.16,chest:.24,neck:.10,head:-.30,rx:.012,ryaw:.12,rfore:.25,rtempo:1.2}),
 saltarina:st({n:'saltarina',tempo:.76,S:1.02,lift:1.9,x:.004,bob:2.4,push:1.1,roll:1.1,turn:1.2,twist:1.15,arm:1.3,out:.10,bend:.12,head:-.05,rx:.004,ryaw:-.06,rtempo:.8,rout:.03,hand:'abierta'})};
export const WALKS=['auto',...Object.keys(GAITS)];
// what each body does when nobody says otherwise
const BY={delgada:'ligera',delgado:'suelta',curvy:'pasarela',fuerte:'pesada',musculoso:'firme',reloj:'pasarela',esbelto:'elegante',atletico:'deportiva',robusto:'pesada',esbelta:'elegante',atleta:'deportiva',voluptuosa:'pasarela',voluptuosa_adulta:'pasarela',esbelta_joven:'elegante',nino:'saltarina',adolescente:'suelta'};
// neighbours that share a style still differ a little
const TWEAK={curvy:{roll:1.3,x:-.014,shift:.014},voluptuosa:{tempo:1.12,roll:1.7,bob:1.1},robusto:{x:.034,yaw:.26,tempo:1.24,roll:1.4,rout:.19,out:.22},atleta:{roll:1.2,x:-.008,out:.05,tempo:.92},esbelta:{roll:1.05,x:-.014},voluptuosa_adulta:{tempo:1.08,roll:1.5,bob:1.05},esbelta_joven:{roll:1.1,x:-.012},adolescente:{tempo:.98,chest:.15,arm:.9}};
export function gaitOf(build,walk='auto'){const k=walk=='auto'||!GAITS[walk]?BY[build]||'normal':walk;return walk=='auto'&&TWEAK[build]?{...GAITS[k],...TWEAK[build]}:GAITS[k]}
const swing=(a,out,bend,cr)=>({up:[out,-cos(a),sin(a)],fore:[out*.35-cr*max(0,a),-cos(a+bend),sin(a+bend)]});
export function walk(t,c,step){const g=c.gait||BASE,o={duty:.6,S:.125*g.S*(c.leg||1),strike:.40*g.strike,push:.62*g.push,lift:.030*g.lift},k=cos(t*TAU),s=sin(t*TAU-.35),w=min(1.2,c.sway)*g.roll,q=g.arm,n=g.twist;
 const A=e=>({...swing(-e*.46*q*cos(t*TAU-.25)+.03,.30+g.out,.34+g.bend-e*.16*cos(t*TAU-.6),.25),shape:g.hand=='abierta'?'natural':g.hand,hand:[0,0,0]});
 return{hips:{p:[(.011*w+g.sway)*s,-.001-.006*g.bob*cos(2*TAU*(t-.05))-(g.bob>1?.004*(g.bob-1):0),.006],r:[.03+g.lean*.4,-.13*k*min(1.3,c.sway)*g.turn,.045*s*w]},spine:[.03+g.lean*.6+g.chest*.4,.10*k*n,-.03*s*w],chest:[.01+g.chest*.6,.15*k*n,-.025*s*w],neck:[g.neck,-.05*k*n,0],head:[-.03+g.head+.015*g.bob*cos(2*TAU*(t-.1)),-.07*k*n,.015*s],
  foot:{L:{x:-.012+g.x,yaw:.05+g.yaw,...step(t,o)},R:{x:-.012+g.x,yaw:.05+g.yaw,...step(t+.5,o)}},arm:{L:A(1),R:A(-1)}}}
export function run(t,c,step){const g=c.gait||BASE,r=x=>1+(x-1)*.6,o={duty:.36,S:.175*r(g.S)*(c.leg||1),strike:.10,push:.66*r(g.push),lift:.125*Math.min(1.15,r(g.lift))*(c.leg||1),kick:.8*r(g.push),z:-.035},k=cos((t-.02)*TAU),s=sin(t*TAU),q=r(g.arm),n=r(g.twist);
 const A=e=>({...swing(-e*.68*q*k-.06,.38+g.out*.7,1.5-g.lean*2-e*.25*k,.30),shape:g.hand=='abierta'?'firme':'suelto'});
 return{hips:{p:[(.006+g.sway*.6)*s,-.004-.024*r(g.bob)*cos(2*TAU*(t-.17)),0],r:[.17,-.22*k*r(g.turn),.04*s*r(g.roll)]},spine:[.08+g.lean*.5+g.chest*.3,.14*k*n,-.02*s*r(g.roll)],chest:[.05+g.chest*.4,.24*k*n,-.02*s],neck:[-.08+g.neck*.5,-.08*k*n,0],head:[-.15+g.head*.5,-.10*k*n,0],
  foot:{L:{x:-.02+g.x*.6,yaw:g.yaw*.5,...step(t,o)},R:{x:-.02+g.x*.6,yaw:g.yaw*.5,...step(t+.5,o)}},arm:{L:A(1),R:A(-1)}}}
export function rest(t,c){const g=c.gait||BASE,b=sin(2*t*TAU),s=sin(t*TAU),q=sin(t*TAU-.7),h=g.shift,e=min(1.4,g.roll);
 const A=m=>({up:[.31+.015*b+g.rout,-1,.03+m*.03*q+g.lean*.6],fore:[.15+g.rout*.5,-1,.30+m*.03*q+g.bend*.8+g.rfore],hand:[0,0,.05],shape:g.hand=='abierta'?'natural':g.hand});
 return{hips:{p:[h+.010*s,-.006+.002*b*g.bob-(g.lean>.1?.012:0),0],r:[g.lean*.3,.03*s,.022*s*e+h*2.6]},spine:[.01+g.lean*.7+g.chest*.4,0,-.018*s*e-h*2],chest:[-.02*b+g.chest*.6,-.03*q,-.012*s-h*1.2],neck:[g.neck,0,0],lift:.02*b,head:[.012*b+.01+g.head*.8,.09*q,.022*s+h],
  foot:{L:{x:.012+g.rx,yaw:.16+g.ryaw,z:.008},R:{x:.012+g.rx+h*.8,yaw:.16+g.ryaw+h*6,z:-.006+h*.6}},arm:{L:A(1),R:A(-1)}}}
