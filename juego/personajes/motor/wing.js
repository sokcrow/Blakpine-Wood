// wing.js — bones and poses of a pair of wings. A pose says where each stretch points; the clip and the mood choose the pose.
export const WINGS={L:[],R:[]};for(const s of'LR')WINGS[s]=['WingArm','WingFore','WingHand','WingSec1','WingSec2','WingSec3','WingPri1','WingPri2','WingPri3'].map(b=>b+s);
export const WINGBONES=[...WINGS.L,...WINGS.R],WINGUP={};
for(const s of'LR'){const w=WINGS[s];w.forEach((b,i)=>WINGUP[b]=i==0?'Chest':i==1?w[0]:i==2||i<6?w[1]:w[2])}
const {sin,cos,PI,max,min,hypot}=Math,TAU=2*PI,nrm=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)},sat=v=>min(1,max(0,v)),ss=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)},mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
// directions in the frame of the back, for the left side: [out, up, forward]. arm, forearm, hand, three groups of secondaries (wrist to elbow),
// three of primaries (tip to wrist) and where the outer face of the wing looks
const P=(a,f,h,s1,s2,s3,p1,p2,p3,n)=>[a,f,h,s1,s2,s3,p1,p2,p3,n];
export const POSES={
 plegadas:P([.64,-.70,-.44],[.34,.94,-.04],[.12,-.94,-.24],[.0,-1,-.08],[-.03,-1,-.06],[-.05,-1,-.05],[.10,-1,-.20],[.05,-1,-.15],[.02,-1,-.12],[.74,.10,.66]),
 entreabiertas:P([.80,-.20,-.56],[.62,.74,-.26],[.62,-.66,-.40],[.24,-.96,-.22],[.14,-.98,-.18],[.06,-.99,-.14],[.60,-.74,-.34],[.46,-.86,-.30],[.34,-.92,-.26],[.50,.06,.86]),
 abiertas:P([.84,.34,-.42],[.90,.40,-.18],[.97,.20,-.10],[.48,-.87,-.14],[.28,-.95,-.12],[.10,-.99,-.10],[.94,.30,-.12],[.90,-.40,-.14],[.52,-.85,-.14],[.10,.06,1]),
 alzadas:P([.72,.60,-.36],[.56,.82,-.10],[.62,.78,-.04],[.76,-.62,-.20],[.52,-.83,-.18],[.24,-.96,-.14],[.56,.82,-.06],[.92,.32,-.18],[.80,-.57,-.20],[.24,-.10,.96]),
 caidas:P([.60,-.78,-.30],[.52,.78,-.34],[.30,-.88,-.36],[.10,-.96,-.26],[.05,-.97,-.24],[.0,-.98,-.20],[.26,-.90,-.36],[.18,-.93,-.32],[.12,-.95,-.28],[.62,.14,.74])};
// at ease they are not shut tight: the long feathers show at both sides
POSES.reposo=P([.70,-.62,-.44],[.46,.88,-.10],[.30,-.90,-.30],[.10,-.99,-.14],[.04,-.99,-.12],[.0,-1,-.10],[.36,-.90,-.24],[.25,-.95,-.20],[.16,-.98,-.16],[.42,.06,.90]);
export const WING_LIST=['auto','plegadas','entreabiertas','abiertas','alzadas','caidas','aleteo'];
const FACE={triste:'caidas',pena:'caidas',miedo:'caidas',sorpresa:'entreabiertas',enojo:'entreabiertas'};
// what each clip does with them: a pose, how much they stir and how many beats they give
const DOES={Caminar:['reposo',.05],Correr:['entreabiertas',.10],Festejar:['abiertas',.5,2],Victoria:['abiertas',.05],Saludar:['entreabiertas',.05],Bailar:['entreabiertas',.22,2],'En guardia':['entreabiertas',.05],Ataque:['entreabiertas',.10],'Ataque especial':['entreabiertas',.10],Combo:['entreabiertas',.10],'Posar con el arma':['abiertas',.04],'Señalar':['entreabiertas',.03]};
const roll=(v,a)=>[v[0]*cos(a)-v[1]*sin(a),v[0]*sin(a)+v[1]*cos(a),v[2]];
// a beat: down with the wing spread, up with the hand folded in. Every stretch follows the one before it
const beat=(q,amp)=>{const w=k=>sin(TAU*q-k),o=POSES.abiertas,fold=.5-.5*cos(TAU*q),up=.5+.5*sin(TAU*q+PI/2);return o.map((v,i)=>{const lag=[0,.45,.95,.55,.45,.35,1.25,1.15,1.05,.4][i],a=amp*cos(TAU*q-lag)*[.62,.74,.86,.55,.45,.35,1,.9,.75,.6][i];return nrm(roll(v,a))})};
export function wingPose(w,clip,t,dur){const force=w.mood!='auto'&&w.mood;if(clip=='Volar')return beat((t*2)%1,.95);let[p,stir,n]=DOES[clip]||[FACE[w.face]||'reposo',.03];if(force=='aleteo')return beat((t*max(1,Math.round(dur*1.7)))%1,.85*min(1.3,.5+w.energy*.5));if(force){p=force;stir=min(stir,.06);n=0}
 if(!force&&clip=='Saltar'){const k=ss(.10,.30,t)*(1-ss(.70,.92,t)),b=beat((t*3+.25)%1,.8);return POSES.reposo.map((v,i)=>nrm(mix(v,b[i],k)))}
 if(!force&&/Ataque|Combo/.test(clip)){const c=clip=='Combo'?3:1,k=.5-.5*cos(TAU*t*c);return POSES.entreabiertas.map((v,i)=>nrm(mix(v,POSES.abiertas[i],k*.55*min(1.4,w.energy))))}
 const q=POSES[p],e=w.energy,cy=max(1,n||Math.round(dur*.3));return q.map((v,i)=>i==9?nrm(v):nrm(roll(v,stir*e*sin(TAU*t*cy-[0,.3,.6,.5,.45,.4,.9,.8,.7][i]))))}
// q: quaternion tools of the rig
export function poseWings(ch,fr,clip,dur,{qm,qi,rot,frame,sub,add,calm}){const J=ch.joints,w=ch.wing;if(!w||!J.WingArmL)return;const F=fr.length;
 for(const s of'LR'){const m=s=='L'?1:-1,W=WINGS[s],M=v=>[m*v[0],v[1],v[2]],b0=POSES.plegadas,
   rest=[sub(J[W[1]],J[W[0]]),sub(J[W[2]],J[W[1]]),w.hand[s],...[3,4,5,6,7,8].map(i=>M(b0[i]))].map(nrm),n0=nrm(M(b0[9]));
  fr.forEach((f,i)=>{const p=wingPose(w,clip,i/F,dur),n=nrm(M(p[9]));W.forEach((b,j)=>{const up=WINGUP[b],G=qm(f.G.Chest,frame(rest[j],n0,nrm(M(p[j])),n));f.Q[b]=qm(qi(f.G[up]),G);f.G[b]=G})});
  for(const b of W){const q=calm(fr.map(f=>f.Q[b]),max(.2,9*dur/F));fr.forEach((f,i)=>{const up=WINGUP[b];f.Q[b]=q[i];f.G[b]=qm(f.G[up],q[i]);f.X[b]=add(f.X[up],rot(f.G[up],sub(J[b],J[up])))})}
  floor(ch,fr,W,{qm,qi,rot,sub,add})}}
// a feather never goes through the floor: the whole wing turns up from its root as much as that instant needs, and eases in and out of it
function floor(ch,fr,W,{qm,qi,rot,sub,add}){const J=ch.joints,F=fr.length,tips=[];
 for(const p of ch.parts)if(/^Ala /.test(p.name))p.P.forEach((v,i)=>{const w=p.W[i],k=Object.keys(w);if(k.every(b=>W.includes(b))&&(i%2==0))tips.push([k.map(b=>[b,w[b],sub(v,J[b])])])});
 if(!tips.length)return;const at=(f,t)=>{const o=[0,0,0];for(const[b,w,v]of t[0]){const q=add(f.X[b],rot(f.G[b],v));for(let e=0;e<3;e++)o[e]+=w*q[e]}return o};
 // only the ends of the feathers can touch it
 const far=tips.map(t=>[hypot(...sub(at(fr[0],t),fr[0].X[W[0]])),t]).sort((a,b)=>b[0]-a[0]).slice(0,Math.ceil(tips.length*.35)).map(q=>q[1]);
 const turn=(a,d)=>{const s=Math.sin(d/2);return[a[0]*s,a[1]*s,a[2]*s,Math.cos(d/2)]},need=fr.map(f=>{const o=f.X[W[0]],V=far.map(t=>sub(at(f,t),o));let c=[0,0,0];for(const v of V)c=add(c,v);const l=hypot(c[0],c[2])||1;/* horizontal axis across the wing */f.lift=[-c[2]/l,0,c[0]/l];
  let d=0;for(let k=0;k<24;k++){const q=turn(f.lift,d);if(Math.min(...V.map(v=>rot(q,v)[1]))+o[1]>=.012)break;d+=.05}return d});
 if(!need.some(d=>d>0))return;const k=Math.max(2,Math.round(F*.12)),top=need.map((_,i)=>{let m=0;for(let e=-k;e<=k;e++)m=Math.max(m,need[(i+e+F*2)%F]);return m});
 fr.forEach((f,i)=>{let d=0,n=0;for(let e=-k;e<=k;e++){const w=k+1-Math.abs(e);d+=w*top[(i+e+F*2)%F];n+=w}const q=turn(f.lift,d/n);
  for(const b of W)f.G[b]=qm(q,f.G[b]);f.Q[W[0]]=qm(qi(f.G[WINGUP[W[0]]]),f.G[W[0]]);for(const b of W.slice(1)){const up=WINGUP[b];f.X[b]=add(f.X[up],rot(f.G[up],sub(J[b],J[up])))}})}
