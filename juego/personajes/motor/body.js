// body.js — one closed all-quad body. Every ring is a set of silhouette corners read from the reference sheets.
import {Shape,lerpP} from './kit.js';
import {lerp,mixW,clamp} from './mesh.js';
export {PARENT} from './rig.js';
// neck [halfwidth, front, back] · cap = medial shoulder point · torso rows [y, halfwidth, front, back, bust]
// arm rings [outerX,outerY, innerX,innerY, front, back] · leg rings [outerX,outerY, innerX,innerY, front, back, frontY?, backY?]
export const BUILDS={
 delgada:{jaw:0,neck:[30,30,-34],cap:[72,331],torso:[[350,70,52,-54,0],[402,80,80,-57,5],[454,83,90,-46,16],[486,71,86,-40,2],[548,63,83,-33,0],[648,102,95,-50,0],[738,123,84,-64,0]],
  arm:[[104,343,98,474,20,-44],[146,420,117,500,18,-46],[186,500,135,525,6,-48],[193,507,139,541,4,-51],[200,515,144,557,3,-55],[270,637,223,672,-12,-72]],hand:[[305,679,227,690,1,-86],[313,733,227,717,2,-88],[293,761,252,759,-20,-78]],
  leg:[[109,832,5,832,74,-47],[85,976,14,982,57,-33],[88,1000,15,997,55,-45],[92,1026,11,1026,43,-54],[96,1063,8,1061,40,-67],[72,1281,20,1281,13,-49],[84,1322,12,1322,60,-57,1338,1313],[96,1364,5,1362,118,-65,1363,1344],[96,1397,5,1397,118,-65]]},
 delgado:{jaw:0.6,neck:[32,37,-31],cap:[78,329],torso:[[348,76,54,-58,0],[402,86,84,-64,0],[463,90,93,-58,0],[500,84,90,-50,0],[551,77,87,-42,0],[638,95,91,-50,0],[742,108,82,-62,0]],
  arm:[[118,342,103,484,20,-52],[152,411,122,512,18,-54],[186,481,134,527,6,-54],[193,487,139,541,8,-58],[200,494,144,555,8,-61],[272,632,223,668,-1,-67]],hand:[[307,685,224,690,13,-84],[309,731,224,727,10,-86],[287,761,246,761,-10,-78]],
  leg:[[103,860,6,860,68,-54],[89,984,12,985,52,-46],[91,1003,14,1000,52,-54],[96,1030,11,1030,38,-63],[100,1067,9,1068,34,-75],[79,1297,22,1290,10,-58],[91,1330,15,1325,64,-66,1339,1320],[103,1358,9,1354,123,-76,1364,1347],[103,1397,9,1397,123,-76]]},
 curvy:{jaw:0.08,neck:[32,36,-41],cap:[80,328],torso:[[348,76,60,-62,0],[402,88,100,-67,14],[448,96,110,-62,24],[488,84,98,-52,2],[542,80,92,-44,0],[634,132,115,-60,0],[752,161,116,-92,0]],
  arm:[[122,340,104,476,16,-54],[162,407,128,494,13,-58],[203,475,149,517,-12,-73],[213,484,153,531,-15,-79],[223,493,156,544,-15,-86],[300,623,246,660,-41,-103]],hand:[[338,681,250,690,-30,-126],[337,726,252,725,-32,-128],[316,758,278,759,-52,-120]],
  leg:[[145,878,1,880,97,-84],[116,981,11,985,72,-49],[121,1004,14,1005,72,-61],[127,1032,11,1036,56,-72],[134,1066,8,1073,50,-91],[93,1287,27,1286,19,-59],[106,1322,19,1322,62,-68,1334,1315],[119,1358,11,1357,129,-77,1360,1351],[119,1397,11,1397,129,-77]]},
 fuerte:{jaw:1,neck:[42,42,-50],cap:[112,330],torso:[[350,108,70,-84,0],[415,122,112,-104,4],[492,121,116,-92,4],[520,112,116,-80,0],[565,105,111,-68,0],[637,123,115,-70,0],[744,144,112,-80,0]],
  arm:[[171,353,140,520,18,-94],[202,414,154,534,14,-92],[236,502,166,549,0,-86],[247,513,171,564,-4,-90],[258,523,177,579,-2,-94],[323,649,256,675,-20,-88]],hand:[[354,685,254,699,-3,-102],[354,732,260,734,-6,-102],[328,761,286,761,-28,-88]],
  leg:[[147,864,3,862,97,-66],[123,969,17,972,79,-47],[127,993,19,993,79,-58],[133,1022,15,1028,68,-72],[142,1057,10,1064,57,-85],[105,1280,35,1270,28,-57],[120,1318,24,1312,61,-68,1319,1312],[135,1355,13,1356,139,-78,1357,1345],[135,1397,13,1397,139,-78]]}};
export const DEFAULT_BODY={height:1.7,build:'delgada',mix:'delgada',mixAmount:0,head:1,shoulders:1,waist:1,hips:1,arms:1,legs:1,hands:1,armDrop:0,bust:1,glutes:1,thighs:1,calves:1,legLength:1,faceWidth:1,chin:'natural',chinSharp:.5,chinLength:.5,jaw:.5,ears:1,ear:'humana'};
const blend=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>v==null?v:blend(v,b[i]??v,t)):lerp(a,b,t);
// head columns 0 (nose) .. 6 (nape); right side is mirrored. NATURAL is the sheet head made narrower; FINE ends in a V, ROUND and SQUARE are the other chins
const FINE=[[[0,61,66],[32,60,59],[63,66,30],[76,77,-14],[64,72,-56],[33,72,-76],[0,75,-81]],
 [[0,101,107],[39,102,99],[77,110,61],[92,122,-12],[80,116,-72],[44,111,-98],[0,110,-107]],
 [[0,153,114],[38,153,106],[79,160,60],[91,170,-14],[81,174,-78],[46,174,-109],[0,174,-119]],
 [[0,206,107],[32,208,100],[75,207,53],[84,210,-15],[74,214,-66],[43,222,-88],[0,226,-98]],
 [[0,226,122],[25,233,97],[59,241,53],[66,243,-8],[55,248,-40],[32,254,-60],[0,256,-64]],
 [[0,253,104],[19,258,93],[46,258,53],[57,254,-6],[49,257,-32],[29,262,-52],[0,264,-56]],
 [[0,299,93],[7,295,88],[41,270,44],[53,264,-7],[43,267,-24],[24,271,-33],[0,272,-36]]];
const SQUARE=[[[0,60,68],[34,59,60],[66,65,30],[80,76,-14],[68,71,-57],[35,71,-77],[0,74,-82]],
 [[0,101,109],[42,102,101],[81,111,61],[96,123,-12],[84,116,-73],[47,111,-99],[0,110,-108]],
 [[0,151,117],[40,151,109],[84,159,61],[96,170,-14],[86,174,-79],[49,174,-110],[0,174,-120]],
 [[0,207,109],[33,209,102],[82,208,54],[91,211,-15],[80,214,-67],[46,222,-89],[0,226,-99]],
 [[0,230,129],[27,236,99],[74,243,53],[81,244,-9],[62,250,-42],[34,254,-61],[0,256,-65]],
 [[0,258,106],[25,261,95],[66,262,52],[74,257,-7],[56,259,-34],[31,262,-53],[0,264,-57]],
 [[0,298,95],[19,297,88],[54,277,43],[65,268,-8],[49,268,-25],[26,271,-34],[0,272,-37]]];
const under=(r4,r5,r6)=>[...[0,1,2,3].map(i=>FINE[i]),r4,r5,r6];
const NATURAL=under([[0,226,123],[26,233,97],[66,245,51],[71,244,-9],[58,249,-41],[32,254,-60],[0,256,-64]],[[0,256,104],[24,261,92],[57,259,50],[62,255,-7],[50,257,-32],[29,262,-52],[0,264,-56]],[[0,291,89],[19,286,80],[47,270,41],[54,264,-7],[44,267,-24],[24,271,-33],[0,272,-36]]);
const ROUND=under([[0,226,122],[27,234,97],[71,244,51],[76,243,-9],[61,249,-41],[33,254,-60],[0,256,-64]],[[0,256,104],[27,262,92],[65,259,50],[68,255,-7],[54,257,-32],[30,262,-52],[0,264,-56]],[[0,287,90],[28,283,80],[56,271,42],[59,264,-7],[47,267,-24],[25,271,-33],[0,272,-36]]);
const CHIN={natural:NATURAL,redonda:ROUND,punta:FINE,cuadrada:SQUARE};
const K=[1,.94,.58,0,-.58,-.94,-1],SX=[0,.5,.88,1,.88,.5,0];
const full=h=>[...h,...h.slice(1,6).reverse().map(([x,y,z])=>[-x,y,z])];
export function section(y,w,f,b,o={}){const c=(f+b)/2*.6;return full(K.map((k,i)=>[w*SX[i],y,k>0?c+(f-c)*k+(i==1?(o.bust||0):0)+(o.x?.[i]||0):c+(c-b)*k]))}
// the chest turns under in a curve: two extra lines between the chest row and the rib row, shared by skin and cloth
export const ROUND_T=[.34,.68];const PROF=[[0,1],[.34,1.03],[.68,.74],[1,0]];
export const chestAt=(a,b,t,on=1)=>{let i=0;while(i<2&&PROF[i+1][0]<t)i++;const[p,q]=[PROF[i],PROF[i+1]],k=lerp(1-t,lerp(p[1],q[1],(t-p[0])/(q[0]-p[0])),on);return a.map((u,c)=>{const v=b[c],r=u.map((x,j)=>lerp(x,v[j],t));if(u[2]>v[2]&&(c<3||c>9))r[2]=v[2]+(u[2]-v[2])*k;return r})};
export const limb=([ox,oy,ix,iy,f,b,fy,by],s,sq=.72)=>{const mx=(ox+ix)/2,my=(oy+iy)/2,hx=(ox-ix)/2,hy=(oy-iy)/2,zc=(f+b)/2,zh=(f-b)/2;return Array.from({length:8},(_,k)=>{const a=k*Math.PI/4,d=k%2?sq/.7071:1,u=Math.sin(a)*d,v=Math.cos(a)*d;return[s*(mx+hx*u),my+hy*u+(v>0?((fy??my)-my)*v:((by??my)-my)*-v),zc+zh*v]})};
export function buildBody(b){b={...DEFAULT_BODY,...b};
 const A=BUILDS[b.build],B=BUILDS[b.mix]||A,D={};for(const k in A)D[k]=b.mixAmount?blend(A[k],B[k],b.mixAmount):structuredClone(A[k]);
 // fine adjustments keep the ring structure
 const T=D.torso,sh=b.shoulders,ds=(D.arm[0][0])*(sh-1);D.cap[0]*=sh;[0,1,2].forEach(i=>T[i][1]*=lerp(sh,1,i*.3));for(const r of[...D.arm,...D.hand]){r[0]+=ds;r[2]+=ds*.8}
 // measures: 1 is the sheet. Each one fades into its neighbours so the outline stays a curve, and depth changes less than width
 const wide=(i,k,d=.6)=>{T[i][1]*=k;for(const q of[2,3])T[i][q]*=lerp(1,k,d)};
 [[2,.12],[3,.6],[4,1],[5,.22]].forEach(([i,k])=>wide(i,lerp(1,b.waist,k),.75));[[4,.12],[5,1],[6,1]].forEach(([i,k])=>wide(i,lerp(1,b.hips,k)));
 const bx=b.bust-1,fem=/delgada|curvy/.test(b.build),X=T.map(()=>[0,0,0]);
 if(bx>0){const h=fem?26:11;X[1]=(fem?[.38,.92,.50]:[.6,.7,.45]).map(v=>v*h*bx);X[2]=(fem?[.46,.94,.72]:[.75,1,.7]).map(v=>v*h*bx);X[3]=(fem?[.10,.24,.12]:[.2,.2,.1]).map(v=>v*h*bx);T[2][1]+=(fem?5:4)*bx;if(fem){T[2][0]-=3*bx;T[3][0]+=8*bx}}
 else{T.forEach(r=>r[4]*=b.bust);T[2][2]+=(fem?7:4)*bx;T[1][2]+=2*bx}
 [[5,.7],[6,1]].forEach(([i,k])=>T[i][3]-=(b.glutes-1)*k*(b.glutes>1?40:18));D.leg[0][5]-=(b.glutes-1)*(b.glutes>1?24:11);
 if(b.armDrop){const a=b.armDrop*Math.PI/180,px=lerp(D.cap[0],D.arm[0][0],.55),py=D.cap[1]+38,rot=(x,y,k)=>{const c=Math.cos(a*k),s=Math.sin(a*k),X=x-px,Y=y-py;return[px+X*c-Y*s,py+X*s+Y*c]};[...D.arm,...D.hand].forEach((r,i)=>{const k=[.35,.8][i]??1;[r[0],r[1]]=rot(r[0],r[1],k);[r[2],r[3]]=rot(r[2],r[3],k)})}
 const fat=(r,k)=>{const mx=(r[0]+r[2])/2,my=(r[1]+r[3])/2,z=(r[4]+r[5])/2;r[0]=mx+(r[0]-mx)*k;r[1]=my+(r[1]-my)*k;r[2]=mx+(r[2]-mx)*k;r[3]=my+(r[3]-my)*k;r[4]=z+(r[4]-z)*k;r[5]=z+(r[5]-z)*k};
 D.arm.forEach((r,i)=>i&&fat(r,b.arms));D.hand.forEach(r=>fat(r,b.hands));D.leg.slice(0,5).forEach((r,i)=>{const w=(r[0]-r[2])*(b.legs-1);r[0]+=w+(i<1?(T[6][1]-A.torso[6][1])*.7*(b.mixAmount?0:1):0);r[4]*=b.legs;r[5]*=b.legs});
 // thighs and calves grow outward and in depth; the inner side only until the legs would touch
 const thick=(r,k)=>{const w=r[0]-r[2],z=(r[4]+r[5])/2,d=lerp(1,k,.8);r[0]+=w*(k-1)*.72;r[2]=Math.max(Math.min(r[2],3),r[2]-w*(k-1)*.28);r[4]=z+(r[4]-z)*d;r[5]=z+(r[5]-z)*d};
 [[0,1],[1,.6],[2,.4],[3,.3]].forEach(([i,k])=>thick(D.leg[i],lerp(1,b.thighs,k)));[[2,.25],[3,.55],[4,1],[5,.35]].forEach(([i,k])=>thick(D.leg[i],lerp(1,b.calves,k)));
 const g=new Shape('Cuerpo',{layer:0,mat:'piel'}),J={},R={torso:[],arm:{L:[],R:[]},leg:{L:[],R:[]}};
 // ---- head
 const hk=b.head,hp=([x,y,z])=>[x*hk,291-(291-y)*hk,z*hk+(1-hk)*10],Hh='Head';
 // chin type first (strong builds lean to a squarer jaw when it is natural), then sharpness, length and widths
 const mixH=(P,Q,k)=>P.map((h,i)=>h.map((q,c)=>q.map((v,a)=>lerp(v,Q[i][c][a],k)))),jw=D.jaw,sh2=(clamp(b.chinSharp)-.5)*2,dl=(clamp(b.chinLength)-.5)*30,fw=b.faceWidth;
 let HD=CHIN[b.chin]||NATURAL;if(HD==NATURAL)HD=mixH(NATURAL,SQUARE,jw*.55);HD=sh2>0?mixH(HD,FINE,sh2):mixH(HD,b.chin=='cuadrada'?SQUARE:ROUND,-sh2);
 const HR=HD.map((h,i)=>full(h.map(([x,y,z],c)=>hp([x*fw*(i>3?1+(b.jaw-.5)*[.10,.18,.22][i-4]*(c==1?.5:1):1),y+(i==6?dl*[1,.95,.3][c]||0:i==5&&c<2?dl*.35:0),z]))));
 const hr=HR.map(r=>g.ring(r,Hh));g.cap12(hr[0],[[0,47,38],[39,44,-6],[0,49,-42],[-39,44,-6]].map(hp),Hh,'cabeza');g.loft(hr,'cabeza',{tag:{z:'cabeza'}});
 // ---- neck and torso
 const[nw,nf,nb]=D.neck,n0=section(280,nw,nf-1,nb).map((p,i)=>[p[0],278+p[2]*.12,p[2]]),n1=section(316,nw,nf,nb).map(p=>[p[0],316+Math.max(0,p[2])*.42,p[2]]);
 const N0=g.ring(n0,{Neck:.4,Head:.6}),N1=g.ring(n1,{Neck:.5,Chest:.5});g.loft([hr.at(-1),N0],'cabeza',{tag:{z:'papada'}});g.loft([N0,N1],'cuerpo',{tag:{z:'cuello'}});
 const rows=T.map(([y,w,f,bk,bu],i)=>{const s=section(y,w,f,bk,{bust:bu,x:X[i]});if(i==0){for(const m of[1,-1]){const c=m>0?3:9;s[c]=[m*D.cap[0],D.cap[1],(f+bk)/2*.6-4];for(const q of m>0?[2,4]:[10,8]){s[q][1]-=5}}}
  if(i==1||i==2)for(const c of[1,11])s[c][1]-=i==2&&bu>10?4:0;
  if(i==6){s[0][1]+=8;s[0][2]*=.78;s[6][1]+=8;s[6][2]*=.72}return s});
 const WT=[['Chest'],['Chest'],['Chest'],{Chest:.6,Spine:.4},['Spine'],{Hips:.75,Spine:.25},['Hips']].map(w=>Array.isArray(w)?{[w[0]]:1}:w);
 const hole=(r,i)=>r<2&&[2,3,8,9].includes(i);
 const ids=rows.map((s,i)=>s.map((p,c)=>i==1&&(c==3||c==9)?-1:g.add(p,WT[i])));
 g.loft([N1,ids[0]],'cuerpo',{tag:{z:'cuello'}});const cv=ROUND_T.map(t=>chestAt(rows[2],rows[3],t,+fem).map(p=>g.add(p,{Chest:1-.4*t,Spine:.4*t})));
 g.loft(ids.slice(0,3),'cuerpo',{tag:{z:'torso'},skip:hole});g.loft([ids[2],...cv,ids[3]],'cuerpo',{tag:{z:'torso',r:2}});for(let i=3;i<6;i++)g.loft([ids[i],ids[i+1]],'cuerpo',{tag:{z:'torso',r:i}});
 // unrolled width of every ring, measured from the front centre and from the back centre: prints use it to go round the body
 const arc=new Map(),dist=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]),roll=(v,P)=>{const n=P.length,h=n/2,run=(c0,st)=>{const o=Array(n).fill(0);let d=0;for(let i=1;i<=h;i++){const u=((c0+st*i)%n+n)%n,w=((c0+st*(i-1))%n+n)%n;d+=dist(P[u],P[w]);o[u]=d}return o};
  const f1=run(0,1),f2=run(0,-1),b1=run(h,-1),b2=run(h,1);v.forEach((id,i)=>{if(id>=0)arc.set(id,[i<=h?f1[i]:-f2[i],i<=h?b1[i]:-b2[i]])})};
 ids.forEach((v,i)=>roll(v,rows[i]));for(const v of cv)roll(v,v.map(i=>g.px[i]));
 const M=g.add([0,D.leg[0][1]<840?764:768,2],'Hips');R.torso=rows;R.WT=WT;R.neck=n1;R.n0=n0;
 for(const s of['L','R']){const m=s=='L'?1:-1,fl=m<0,c=k=>m>0?k:(12-k)%12;
  // ---- arm: the 8 edges left by the armhole become an 8-sided tube
  const h=[ids[1][c(2)],ids[0][c(2)],ids[0][c(3)],ids[0][c(4)],ids[1][c(4)],ids[2][c(4)],ids[2][c(3)],ids[2][c(2)]],U='UpperArm'+s,F='Forearm'+s,Ha='Hand'+s,Fi='Fingers'+s;
  const wa=[{[U]:.7,Chest:.3},{[U]:1},{[U]:.85,[F]:.15},{[U]:.5,[F]:.5},{[U]:.15,[F]:.85},{[F]:.5,[Ha]:.5}];
  const ar=D.arm.map(r=>limb(r,m)),hd=D.hand.map((r,i)=>limb(r,m,i==2?.66:.7));R.arm[s]=ar;R.wa={...R.wa,[s]:[...wa,{[Ha]:1},{[Ha]:.6,[Fi]:.4}]};R.hand={...R.hand,[s]:hd};
  const ri=[h,...ar.map((r,i)=>g.ring(r,wa[i]))],hi=hd.map((r,i)=>g.ring(r,i?i==1?{[Ha]:.6,[Fi]:.4}:Fi:Ha));
  g.loft(ri,'brazo',{tag:{z:'brazo',s},flip:fl});
  const all=[ri.at(-1),...hi];g.loft(all,'brazo',{tag:{z:'mano',s},flip:fl,skip:(r,i)=>r==1&&i==7});g.cap(hi[2],'brazo',!fl,{z:'mano',s});
  {// thumb: extruded from the front-inner face of the fist
   const q=[hi[0][7],hi[1][7],hi[1][0],hi[0][0]],pp=q.map(i=>g.px[i]),cen=pp.reduce((a,p)=>a.map((v,i)=>v+p[i]/4),[0,0,0]);const t=pp.map((p,i)=>g.add([lerp(p[0],cen[0],.3)-m*5,lerp(p[1],cen[1],.25)+(i==1||i==2?11:7),lerp(p[2],cen[2],.3)+11],'Thumb'+s));
   for(let i=0;i<4;i++){const j=(i+1)%4;g.face([q[i],q[j],t[j],t[i]],'brazo',{z:'mano',s},fl)}g.face(t,'brazo',{z:'mano',s},fl)}
  // ---- leg: half the hip ring plus the shared crotch vertex
  const l0=[1,2,3,4,5,6].map(k=>ids[6][c(k)]);l0.push(M,ids[6][0]);const Th='Thigh'+s,S='Shin'+s,Fo='Foot'+s,To='Toes'+s;
  const wl=[{[Th]:1},{[Th]:.85,[S]:.15},{[Th]:.5,[S]:.5},{[Th]:.12,[S]:.88},{[S]:1},{[S]:.5,[Fo]:.5},{[Fo]:1},null,null];
  const lr=D.leg.map((r,i)=>limb(r,m,i>6?.9:.72));R.leg[s]=lr;R.wl={...R.wl,[s]:wl.map((w,i)=>w||{[Fo]:1})};const li=[l0,...lr.map((r,i)=>g.ring(r,wl[i]||(p=>p[2]>55?{[To]:.8,[Fo]:.2}:{[Fo]:1})))];
  g.loft(li,'cuerpo',{tag:{z:'pierna',s},flip:fl});arc.set(M,[0,0]);li.slice(1).forEach((v,i)=>{roll(v,lr[i]);for(const id of v){const[a,c]=arc.get(id);arc.set(id,[m*(a+m*lr[i][0][0]),m*(c+m*lr[i][4][0])])}});
  g.cap(li.at(-1),'cuerpo',!fl,{z:'suela',s});
  const mid=r=>[m*(r[0]+r[2])/2,(r[1]+r[3])/2,(r[4]+r[5])/2],a=D.arm;
  J['Shoulder'+s]=[m*nw*.8,345,-10];J[U]=[m*lerp(D.cap[0],a[0][0],.55),D.cap[1]+38,(a[0][4]+a[0][5])/2];J[F]=mid(a[3]);J[Ha]=mid(a[5]);J[Fi]=mid(D.hand[1]);J['Thumb'+s]=[m*D.hand[0][2],D.hand[0][1]+8,D.hand[0][4]-10];
  J[Th]=[m*T[6][1]*.48,T[6][0]-10,0];J[S]=mid(D.leg[2]);J[Fo]=mid(D.leg[5]);J[To]=[J[Fo][0],1372,60]}
 Object.assign(J,{Hips:[0,T[5][0]+10,8],Spine:[0,T[4][0]+5,8],Chest:[0,T[3][0]-10,2],Neck:[0,318,-3],Head:[0,280,-2]});
 // ---- ears: small closed shells behind the cheek line
 const ex=HR[3][3][0]/hk-2,elf=b.ear=='elfo';
 for(const m of[1,-1]){const e=b.ears,P=([x,y,z])=>hp([m*(ex+x*e),208+(y-208)*e,-20+(z+20)*e]);
  const back=elf?[[0,184,-16],[27,166,-28],[62,139,-46],[33,192,-38],[10,231,-26],[-2,231,-14]]:[[0,182,-16],[14,174,-24],[27,186,-36],[25,212,-36],[9,233,-26],[-2,232,-14]],
   front=elf?[[1,184,-5],[27,167,-18],[61,141,-41],[33,191,-28],[10,230,-15],[-2,231,-5]]:[[1,182,-5],[15,175,-10],[28,187,-24],[26,212,-24],[10,232,-15],[-2,232,-5]];
  g.solid(()=>{const f=g.ring(front.map(P),Hh),k=g.ring(back.map(P),Hh);g.loft([k,f],'cabeza',{tag:{z:'oreja'},flip:m>0});g.cap(f,'cabeza',m<0,{z:'oreja'});g.cap(k,'cabeza',m>0,{z:'oreja'})})}
 const patches={f:[],b:[]};for(const F of g.F){const k=F.chart=='cuerpo_f'?'f':F.chart=='cuerpo_b'?'b':0;if(k&&F.f.every(i=>arc.has(i)))patches[k].push({p:F.uv,s:F.f.map(i=>arc.get(i)[k=='f'?0:1])})}
 return{part:g,patches,fem,full:fem?clamp((T[2][4]+X[2][1]-12)/32):0,joints:J,rows:R,D,spec:b,head:HR,hp,jaw:jw,earX:ex,fw,bustZ:D.torso[2][2]+X[2][1],chinY:HR[6][0][1]}}
