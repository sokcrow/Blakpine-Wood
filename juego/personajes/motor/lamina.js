// lamina.js — the face of the drawn sheets: flat planes of shade with a clean edge, their eyes, brows and small noses. Used by the finished heads.
// Three sheets: the fine head, the square head and the head of the boys. Everything here is written in the pixels of its own sheet.
import {lerp,clamp} from './mesh.js';
// front view: middle, pixels per unit, crown · side view: pixels per unit, crown, front of the head and its depth
const SHEET={fina:{x:340,f:1.679,y:89,s:1.654,sy:91,sx:726,z:101},cuadrada:{x:335.5,f:1.691,y:88,s:1.663,sy:90,sx:727,z:102},joven:{x:315,f:2.034,y:15,s:2.026,sy:15,sx:727,z:101},mujer:{x:332.5,f:1.893,y:15,s:1.932,sy:14,sx:946,z:-22},chica:{x:316.3,f:2.0486,y:13.5,s:2.004,sy:13.3,sx:739,z:97},infante:{x:323.4,f:1.9893,y:28,s:1.945,sy:36,sx:698,z:108}};
const r1=v=>Math.round(v*100)/100;
// ---------- eye and brow of the two men, right side of the drawing, with the same corners in both, so one turns into the other.
// The rig places eyes 17 lower than they are drawn and turns round x 45
const EYES={fina:{top:291,
 o:[[375,317],[383,312.6],[390,309],[404,304.7],[424,301.2],[442,301],[441,305],[439,309.5],[434,316.5],[429,320.5],[423,323.7],[416,325.8],[405,327],[393,327],[384,326.3],[379,322]],
 l:[[371,318.7],[376,312.6],[381,307.8],[390,301.4],[397,298.6],[406,296],[420,293.2],[436,291.4],[459,291],[452,302],[443,314],[434,322],[427,325.4],[416,326.6],[423,323.5],[429,320.2],[434,316.2],[439,309],[442,301],[424,301.2],[404,305],[390,309.6],[380,315]],
 fold:[[371,306.6],[377,300],[384,294.8],[398,291.6],[415,289.6],[432,288.6],[415,291.2],[400,294.4],[389,298.4],[380,303]],
 i:[407,306,17,26.6],cut:[406,325,13.5,9.6],glow:[406,328.5,9.6,8.8],h:[406,312.8,3.4,6],pupil:0,
 brow:[[365,298.4],[371,290],[377,282.4],[386,279.3],[396,276],[410,272.2],[424,269.4],[438,268.2],[457.5,268.4],[440,272.4],[418,279.4],[400,286.2],[384,292.4]]},
cuadrada:{top:290.8,
 o:[[373,309.4],[379,305],[387,302],[399,299.8],[414,298.2],[432,297.2],[431,299.4],[429,302.2],[426.4,305.6],[423.6,308.4],[420,310.8],[415,312.4],[407,313.4],[396,313.6],[385,313.2],[378,311.8]],
 l:[[370,310.4],[374,305.6],[379,301],[386,298],[393,296],[403,294],[415,292.2],[430,291],[447.5,290.8],[441,296.4],[433,303],[425.6,309.2],[419.6,312],[410,313.8],[415.6,312],[420.4,309.8],[424.4,306.6],[428.4,302.2],[432,297.2],[414,298.4],[399,300],[388,302.2],[378,306.4]],
 fold:[[368,303.4],[373,297.4],[380,293.4],[393,290.4],[410,288.6],[433,289],[412,290.2],[395,292.4],[384,295.2],[375,299.4]],
 i:[400,301.5,13.4,16],cut:[400,310.6,12.4,7.2],glow:[400,313.4,9,4.6],h:[399.6,303.6,2.5,4.4],pupil:1,
 brow:[[356,296.2],[360.4,289],[365,281.4],[379,278],[393,275.2],[407,272.2],[421,269.2],[437,267.2],[454,270.1],[438,276.6],[418,282.6],[398,287.2],[377,291.8]]},
// the woman: a long eye with a heavy lined lid that ends in two points, two small lashes below, a thin arched brow
mujer:{top:253,
 o:[[378.5,287],[384,281.4],[392,275.6],[401,270.4],[414,266.2],[428,263.7],[440,263],[456,266.5],[453,274],[449,282.4],[444,289.4],[438,294.6],[430,297.2],[418,298],[404,298],[391,296.6],[382,294.6],[379,291]],
 l:[[369.6,289.6],[375.4,283],[382.6,275.8],[374.4,278.8],[384,271.4],[392,266.4],[402,260.6],[414,256],[428,253.4],[442,252.4],[452,249.8],[464,245.2],[454.4,254.6],[462,256.7],[471,257.2],[481,255.6],[476,261],[467.5,268.5],[459,280],[450.6,290],[455.4,294.6],[447,293.4],[440.6,297],[443.6,302.4],[436.4,298.9],[428,299.7],[415,300.1],[402,299.3],[391,296.9],[404,297.5],[418,297.4],[430,296.5],[438,294],[444,288.6],[449,281.8],[453,273.5],[456,266.5],[440,263],[428,263.7],[414,266.2],[401,270.4],[392,275.6],[381,282.6]],
 fold:[[369,272],[374,264.5],[380,259.5],[390,254],[402,250.4],[416,248],[433,246.7],[416,249.8],[402,253],[390,258],[380,264]],
 i:[412.4,278.5,20.6,22.4],cut:[412.4,297,21,16.5],glow:[412,298,10.5,9],h:[412,278.4,4.2,5.4],pupil:0,ring:[412,279.6,6.6,8.6],
 brow:[[366,251],[370,246],[376,240],[382,235.2],[392,229.6],[405,224.8],[420,220.5],[436,217.6],[452,216.4],[464,216.8],[471,218],[477,220.3],[466,219.4],[452,220],[438,222.6],[420,228],[402,235.2],[386,241.8],[374,247.2]]},
// the teenage girl: a big open eye, a lid of long lashes, a thin brow. Its iris has four bands and a tall light
chica:{top:267,lid:'#1c1840',sh:6.2,
 o:[[368,316],[369,307],[374,300],[379,296],[384,291],[392,286.5],[402,283.5],[412,282.7],[422,283],[430,284],[440,287.5],[453,296.5],[452,304],[449,313],[446,321],[441,329.5],[434,335.5],[426,340],[416,343],[402,344],[391,342.6],[382,338.5],[375,332],[370,324]],
 l:[[361.5,311.5],[366,302],[372,292.5],[363,298.6],[370,290.6],[378,283],[388,276],[400,270.5],[414,267.5],[424,261.5],[431.6,254.3],[430,261.5],[427,268],[437,269.5],[447,272.2],[458,269],[469.4,262.8],[464.5,272],[457.5,279.7],[465,284.5],[473,288],[482.5,289],[475,296],[465.5,302],[459,312],[450,322],[441,330.3],[446,321],[449,313],[452,304],[453.4,296.5],[440,287.5],[430,284],[422,283],[412,282.7],[402,283.5],[392,286.5],[384,291],[379,297],[370,303.5]],
 more:[[[434.6,336.6],[438.6,334.3],[443.4,341.4]],[[425.4,341.2],[430,339.8],[432.5,347.6]],[[387,341.4],[395,343.4],[403,344],[411,343.6],[418,342.6],[410,345.8],[402,346.2],[393,345]]],
 fold:[[361,284.8],[367,276],[374,269.5],[383,264],[394,261],[404,260],[415,260.5],[402,262.4],[391,265.2],[379,270.4],[369,277.6]],
 i:[405.2,309,27.8,35],mid:[404,331,40,24],cut:[404,340,30,20],glow:[402.4,336.5,15.2,8.8],h:[401.7,306.4,3.3,12.4],dot:[388.6,297.6,3.7,3.3],pupil:0,ring:[403,311,10,15.8],
 brow:[[359.6,246.6],[366,238],[375,230],[386,223.5],[400,219.6],[416,218.4],[432,219.8],[448,223.4],[463.5,228.2],[447,226.6],[430,225.2],[412,225.8],[395,229.8],[378,237]]},
// the child: a tall round eye, a soft lid without lashes, and a star of light
infante:{top:292.6,lid:'#4a2c29',sh:7,star:1,
 o:[[377,331],[380,324],[385,318],[393,311],[404,305.4],[418,303.4],[430,304],[442,307.6],[454,315],[462,325],[465.4,336],[463.4,350],[457,363],[448,371.6],[436,376.6],[420,378.4],[404,377.6],[392,373],[383.4,363],[378.6,350],[377,340]],
 l:[[372,331.8],[377.4,320.6],[385,310],[396,301],[408,295.2],[420,292.8],[434,293],[448,297.2],[460,305],[469,316.4],[474.2,333],[470,344.6],[463,357],[456,365],[461,354],[464.6,344],[465.4,336],[462,325],[454,315],[442,307.6],[430,304],[418,303.4],[404,305.4],[393,311],[385,318],[378.6,325]],
 fold:[[378,307],[383,300],[391,294],[402,290],[416,288.2],[430,287.6],[416,290.4],[403,293],[393,297.4],[385,303]],
 i:[410.5,340,30,38.6],mid:[410.5,371,36,38],cut:[410.5,430,30,20],more:[],glow:[410.5,366.4,17.4,12],h:[410.4,323.6,12.8,14.4],dot:[397.6,364.4,4.6,4.8],pupil:0,ring:[410.5,340,9.4,14.4],
 brow:[[373,266],[380,258],[390,251.5],[402,247.5],[416,245.7],[430,246.2],[446,250],[460,257],[474,264.7],[462,260.6],[446,256.6],[430,254.8],[414,255.4],[398,258],[384,262.4]]}};
const lines=(K,q)=>{const S=SHEET[K],E=EYES[K],p=T=>T.map(([x,y])=>[(x-S.x)/S.f,46.2+(y-S.y)/S.f+17]),e=([x,y,a,b])=>[...p([[x,y]])[0],a/S.f,b/S.f];return q=='more'?(E.more||[]).map(p):q in{o:1,l:1,fold:1,brow:1}?p(E[q]):q=='top'?p([[0,E.top]])[0][1]:q=='pupil'?E.pupil:e(E[q])};
const mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>mix(v,b[i],t)):r1(lerp(a,b,t)),path=P=>'M'+P.map(p=>p.join(' ')).join('L')+'Z';
// sq: 0 the fine head, 1 the square one
export const eyeOfSheet=sq=>{const E={lam:1};for(const q of['top','o','l','fold','i','cut','glow','h','pupil','brow']){const v=mix(lines('fina',q),lines('cuadrada',q),sq);E[q]=/^(o|l|fold|brow)$/.test(q)?path(v):v}return E};
// a sheet eye by its name: the painted face reads the same corners
const NAMED={delineado:'mujer',luminoso:'chica',estrella:'infante'};
export const sheetEye=(name,sq)=>{const K=NAMED[name];if(!K)return name=='filoso'?eyeOfSheet(sq):null;const E={lam:1};for(const q of['top','o','l','fold','i','cut','glow','h','pupil','brow','ring']){const v=mix(lines(K,q),lines(K,q),0);E[q]=/^(o|l|fold|brow)$/.test(q)?path(v):v}if(EYES[K].more){for(const q of['mid','dot'])E[q]=lines(K,q);E.l+=lines(K,'more').map(P=>path(P.map(p=>p.map(r1)))).join('');E.lid=EYES[K].lid;E.sh=EYES[K].sh/SHEET[K].f;E.star=EYES[K].star}return E};
export const plainEye=name=>{const E=sheetEye(name);return{top:E.top,o:E.o,l:E.l,c:E.l,i:E.i,p:E.ring,h:[E.h,0],f:E.fold.replace('Z','').split('L').slice(0,7).join('L')}};
export const SCLERA='#f1dac4',SCLERA_SHADE='#ccb5a3',LIGHT='#fbe6c6',LID='#2b1c19';
// ---------- planes of shade, drawn on the side view and laid on the skull by angle and height, so they meet on every side
const SIDE={
 // the turn of the forehead · the side and back of the skull · the nape
 fina:[[[.992,.978,.968],[[789,200],[787,262],[905,352],[905,310],[880,268],[855,218]]],
  [[.980,.949,.927],[[789,200],[828,161],[880,154],[952,147],[985,128],[1016,150],[1040,185],[1085,200],[1085,254],[1060,254],[1047,268],[1031,292],[1017,312],[980,333],[962,370],[905,376],[902,350],[905,310],[880,268],[855,218]]],
  [[.920,.860,.827],[[1085,254],[1060,254],[1047,268],[1031,292],[1017,312],[980,333],[965,360],[938,398],[938,440],[1085,440]]]],
 // here the side of the jaw is a plane too
 cuadrada:[[[.994,.984,.976],[[797,202],[797,262],[842,367],[889,335],[888,300],[882,268],[850,218]]],
  [[.988,.963,.948],[[797,202],[828,162],[950,148],[985,128],[1018,140],[1050,197],[1035,190],[998,205],[882,268],[850,218]]],
  [[.985,.957,.940],[[842,367],[889,335],[888,300],[882,268],[906,305],[912,400],[903,460],[860,480],[805,500],[812,478]]],
  [[.966,.925,.900],[[998,205],[1035,190],[1050,197],[1085,197],[1085,252],[1058,255],[1042,283],[1017,310],[980,334],[940,372],[908,372],[906,305],[882,268]]],
  [[.905,.845,.812],[[1085,252],[1058,255],[1042,283],[1017,310],[980,334],[960,372],[938,398],[938,440],[1085,440]]]],
 // the woman: temple, marked cheek down to the jaw, and the back of the skull in three steps
 mujer:[[[.985,.973,.968],[[790,216],[825,157],[882,112],[985,111],[1070,116],[1170,118],[1170,170],[1092,172],[1000,202],[953,200],[953,262],[908,268],[860,250]]],
  [[.966,.941,.930],[[908,268],[940,262],[940,368],[908,368],[890,421],[803,462],[790,470],[800,415],[812,380],[825,340],[880,297]]],
  /* the back in three level steps, the same on both sides */
  [[.942,.905,.889],[[893,202],[1000,202],[1092,172],[1170,170],[1170,240],[1092,244],[1010,266],[912,268]]],
  [[.884,.827,.803],[[912,268],[1010,266],[1092,244],[1170,240],[1170,303],[1092,306],[1020,325],[906,330]]],
  [[.815,.735,.700],[[1170,303],[1092,306],[1020,325],[906,330],[906,368],[888,423],[888,470],[1170,470]]]],
 // the girls: the side of the head begins behind the temple, two steps and the nape
 chica:[[[.985,.962,.950],[[822,117],[905,45],[968,52],[1064,111],[970,143],[887,178]]],
  [[.952,.905,.888],[[887,178],[970,143],[1064,111],[1110,124],[1175,124],[1175,246],[1110,248],[1034,250],[944,285],[916,323],[902,303]]],
  [[.905,.838,.812],[[944,285],[1034,250],[1110,248],[1175,246],[1175,338],[1110,340],[1066,348],[1020,366],[985,366],[940,330],[925,310]]],
  [[.835,.750,.715],[[1020,366],[1066,348],[1110,340],[1175,338],[1175,480],[908,480],[908,440],[926,402],[936,372],[985,366]]]],
 // the child, boy or girl: temple, crown, side, back in two steps and the nape
 infante:[[[.972,.949,.929],[[806,216],[893,190],[962,176],[932,270],[856,292],[828,252]]],
  [[.976,.957,.938],[[962,176],[993,83],[1070,86],[1085,190],[1042,203]]],
  [[.936,.887,.869],[[962,176],[1042,203],[1026,299],[932,270]]],
  [[.900,.832,.812],[[932,270],[1026,299],[1042,333],[1000,358],[980,400],[892,400],[874,355],[856,292]]],
  [[.905,.840,.820],[[1042,203],[1085,190],[1118,201],[1118,312],[1100,312],[1042,333],[1026,299]]],
  [[.950,.910,.892],[[1118,201],[1190,201],[1190,312],[1118,312]]],
  [[.861,.774,.750],[[1042,333],[1100,312],[1190,312],[1190,396],[1090,392],[985,392],[985,375],[1000,358]]],
  [[.817,.723,.690],[[1190,396],[1090,392],[985,392],[898,392],[893,440],[878,466],[900,520],[1190,520]]]],
 joven:[[[.978,.950,.932],[[820,100],[900,50],[998,44],[1016,138],[960,152],[895,182],[840,205],[793,232],[803,170]]],
  [[.972,.938,.916],[[793,232],[840,205],[895,182],[913,285],[850,275],[800,243]]],
  [[.948,.902,.883],[[895,182],[960,152],[1016,138],[998,44],[1094,70],[1108,180],[1016,138],[1000,273],[1003,333],[915,333],[913,285]]],
  [[.913,.849,.825],[[1016,138],[1108,180],[1094,70],[1170,150],[1170,290],[1086,297],[1034,310],[1003,333],[1000,273]]],
  [[.845,.752,.715],[[1003,333],[1034,310],[1086,297],[1170,288],[1170,470],[950,470],[950,430],[996,395]]]]};
export const TONE={neck:[.952,.907,.879],deep:[.675,.575,.545]};
// the shade beside the nose; the boys have a light one
export const NOSE={mujer:[.955,.905,.895],fina:[.755,.645,.615],cuadrada:[.755,.68,.65],joven:[.893,.794,.753],chica:[.885,.79,.765],infante:[.925,.848,.815]};
// the head at a height: half width and depth of its outline all round, from the drawn rings
const Z0=-6,ring=(R,y)=>R[0].map((_,c)=>{let i=0;while(i<R.length-2&&R[i+1][c][1]<y)i++;const a=R[i][c],b=R[i+1][c],t=clamp((y-a[1])/((b[1]-a[1])||1));return a.map((v,k)=>lerp(v,b[k],t))});
const angle=(R,z,y)=>{const r=ring(R,y),z0=Math.max(...r.map(p=>p[2])),z1=Math.min(...r.map(p=>p[2]));if(z>=z0)return 0;if(z<=z1)return Math.PI;for(let c=0;c<r.length/2;c++){const a=r[c],b=r[c+1];if((a[2]-z)*(b[2]-z)<=0){const t=(z-a[2])/((b[2]-a[2])||1);return Math.atan2(lerp(a[0],b[0],t),z-Z0)}}return Math.PI/2};
// how far back the socket is pressed, so from the side the eye is as wide as drawn (rows 2 and 3)
export const SOCKET={mujer:{2:8,3:9},chica:{2:6,3:8},infante:{2:4,3:5},fina:{2:16.5,3:20.5},cuadrada:{2:12,3:14},joven:{2:3,3:4}};
export const planes=(R,K)=>{const S=SHEET[K],sy=y=>46.2+(y-S.sy)/S.s,sz=x=>S.z-(x-S.sx)/S.s;const L=SIDE[K].map(([t,P])=>[t,P.flatMap((p,i)=>{/* long edges bend with the skull */const q=P[(i+1)%P.length],n=Math.max(1,Math.ceil(Math.hypot(p[0]-q[0],p[1]-q[1])/12));return Array.from({length:n},(_,k)=>{const x=lerp(p[0],q[0],k/n),y=sy(lerp(p[1],q[1],k/n));return[angle(R,sz(x),y),y]})})]);L.kid=K=='infante';return L};
// paint them on one chart: every triangle of the head pulls its own piece of the drawing
export function shadeHead(x,part,chart,hp1,PL,tint){for(const F of part.F){if(F.chart!=chart||!F.lam)continue;const Q=F.f.map((v,i)=>{const p=hp1(part.px[v]);return[Math.atan2(Math.abs(p[0]),p[2]-Z0),p[1],...F.lam[i]]});
  for(const T of[[Q[0],Q[1],Q[2]],[Q[0],Q[2],Q[3]]]){const[a,b,c]=T,d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(d)<(PL.kid?.02:1e-4)){if(PL.kid&&a[1]>200){/* thin folds of the nape take its tone whole */x.fillStyle=x.strokeStyle=tint(PL.at(-1)[0]);x.lineWidth=1.5;x.beginPath();T.forEach((q,i)=>x[i?'lineTo':'moveTo'](q[2],q[3]));x.closePath();x.fill();x.stroke()}continue}const f=k=>[((b[k]-a[k])*(c[1]-a[1])-(c[k]-a[k])*(b[1]-a[1]))/d,((c[k]-a[k])*(b[0]-a[0])-(b[k]-a[k])*(c[0]-a[0]))/d],[A,C]=f(2),[B,D]=f(3),E=a[2]-A*a[0]-C*a[1],G=a[3]-B*a[0]-D*a[1];
   const y0=Math.min(a[1],b[1],c[1]),y1=Math.max(a[1],b[1],c[1]);if(y1<74)continue;
   x.save();x.beginPath();/* a hair wider than the triangle, so no seam shows */const m=[(a[2]+b[2]+c[2])/3,(a[3]+b[3]+c[3])/3];T.forEach((q,i)=>{const l=Math.hypot(q[2]-m[0],q[3]-m[1])||1,k=1+(PL.kid?1.1:.5)/l;x[i?'lineTo':'moveTo'](m[0]+(q[2]-m[0])*k,m[1]+(q[3]-m[1])*k)});x.clip();
   for(const[t,P]of PL){x.beginPath();P.forEach(([u,v],i)=>x[i?'lineTo':'moveTo'](A*u+C*v+E,B*u+D*v+G));x.closePath();x.fillStyle=tint(t);x.fill()}x.restore()}}}
// what is painted on the front of the face runs on over its sides
export function wrapFront(x,part,chart,draw){for(const F of part.F){if(F.chart!=chart||!F.lam)continue;const Q=F.f.map((v,i)=>[part.px[v][0],part.px[v][1],...F.lam[i],part.px[v][2]]);if(Q.some(q=>q[4]<8))continue;
  for(const[a,b,c]of[[Q[0],Q[1],Q[2]],[Q[0],Q[2],Q[3]]]){const d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(d)<1)continue;const f=k=>[((b[k]-a[k])*(c[1]-a[1])-(c[k]-a[k])*(b[1]-a[1]))/d,((c[k]-a[k])*(b[0]-a[0])-(b[k]-a[k])*(c[0]-a[0]))/d],[A,C]=f(2),[B,D]=f(3);
   x.save();x.beginPath();for(const[i,q]of[a,b,c].entries())x[i?'lineTo':'moveTo'](q[2],q[3]);x.closePath();x.clip();x.transform(A,B,C,D,a[2]-A*a[0]-C*a[1],a[3]-B*a[0]-D*a[1]);draw();x.restore()}}}
// ---------- nose: a small pyramid. Its left side is the triangle of shade of the front view; on the right a narrow strip along the ridge, that only
// shows when the head turns, is the chevron of the three quarter view
export function nose(g,[A,S_,B,P,U],hp,W,T,ink,both,side){const V=q=>g.add(hp(q),W),a=V(A),b=V(B),p=V(P),l=V([-S_[0],S_[1],S_[2]]),r=V(S_),e=V([both?S_[0]:.35,P[1],P[2]-9]),/* hers has two tones: under the tip the shade is deeper */kid=side=='infante',low=(kid||side=='mujer')&&V(kid?[-S_[0],lerp(P[1],B[1],.05),S_[2]+.4]:[-S_[0]*.82,lerp(P[1],B[1],.42),lerp(S_[2],B[2],.4)]),low2=kid&&V([S_[0],lerp(P[1],B[1],.05),S_[2]+.4]),t=n=>({...T,z:'oreja',nose:n});
 /* a light slope leads from between the eyes to where the shade begins: seen from the side the ridge is long and straight */
 const u=V(U),mid=x=>V([x*S_[0]*.5,(U[1]+S_[1])/2,(U[2]+S_[2])/2-(side?.4:0)]),m=mid(-1),m2=mid(1),k=g.F.length;for(const[f,n]of[...low?[[[a,l,low,p],1],[[low,b,p,p],4]]:[[[l,b,p,a],1]],...kid?[[[p,low2,r,a],1],[[p,b,low2,low2],4],[[low2,b,r,r],3]]:[[[p,b,e,a],1],[[e,b,r,a],3]],[side?[m,l,a,u]:[l,a,u,m],3],[[a,r,m2,u],3],[[u,m2,r,b],3],...low?[[[u,low,l,m],3],[[u,b,low,low],3]]:[[[u,b,l,m],3]]]){const F=g.face(f,'cabeza',{...t(n),/* the hidden back of the slope draws no line */...(side&&f.includes(u)&&f.includes(b)&&{nopen:1,back:1})});if(side){F.chart='cabeza_f';F.uv=F.f.map(i=>g.px[i].slice(0,2))}}for(const i of[a,b,l,r,e,u,m,m2,...low?[low]:[],...low2?[low2]:[]])ink[i]=-.1;ink[p]=.32;ink[a]=.13;ink[u]=.2;return k}
// from the side the nose is all light, as drawn: over each shaded face lies a leaf of skin whose ridge stands out sideways, so from the front it is turned
// away and only shows once the head has turned enough (left face at about 10 degrees, right strip at about 45)
export function noseLight(g,k,[A,S_,B,P],hp,W,T,both,kid){const F0=g.F[k],two=g.F[k+1].tag.nose==4,F1=g.F[k+1+two];for(const[F,x]of[[F0,-(S_[0]+(P[2]-S_[2])*.17)],...two?[[g.F[k+1],-(S_[0]+(P[2]-S_[2])*.17)]]:[],...kid?[[g.F[k+3],S_[0]+(P[2]-S_[2])*.17]]:[],[F1,kid?S_[0]+(P[2]-S_[2])*.17:(both?S_[0]:.35)+9*.95]]){const tip=hp(P),q=F.f.map(i=>{const p=g.px[i],at=Math.abs(p[0]-tip[0])+Math.abs(p[1]-tip[1])+Math.abs(p[2]-tip[2])<1e-6;return g.add(at?hp([x,P[1],P[2]]):[p[0]+(x<0?-.12:.12),p[1],p[2]],W)});
  const L=g.face(q,'cabeza',{...T,z:'oreja',nose:3,nopen:1});L.chart='cabeza_f'}}

// ---------- broad nose of the grown men: a wide flat bridge, a blunt tip with a face of its own to the front, two wings with volume and a foot under them.
// Every measure is of the mesh, and the shade is one tone for each of its planes, so nothing is drawn where there is no nose.
// top, mid: half width of the bridge · tip: half width and height of the front of the tip · wing: out to the side, how far it stands, top and foot · tone of each plane
const BROAD={orco:{root:5,mid:7.5,tip:11,low:9,h:9,wing:25,out:.58,rise:16,flat:4,drop:3},goliat:{root:5,mid:6.2,tip:8,low:6.5,h:9.5,wing:19,out:.50,rise:12,flat:1.5,drop:1},semiorco:{root:4.2,mid:6,tip:9,low:7.4,h:8.5,wing:21,out:.55,rise:13.5,flat:3,drop:2},/* hers is short and soft: broad, never the nose of a man */orca:{root:3.4,mid:4.4,tip:7,low:5.6,h:6.5,wing:16.5,out:.46,rise:9,flat:1.5,drop:1},semiorca:{root:3,mid:3.7,tip:5.8,low:4.8,h:6,wing:14,out:.44,rise:8,flat:1,drop:.6},goliata:{root:3.2,mid:3.9,tip:5.8,low:4.8,h:6.5,wing:14,out:.44,rise:8.5,flat:1,drop:.6},humano:{root:3.6,mid:4.8,tip:7.2,low:6,h:8,wing:17.5,out:.52,rise:11,flat:2,drop:1}};
export const WIDE_TONE={5:[.80,.715,.68],6:[.60,.49,.45],7:[.60,.49,.45],8:[.90,.86,.84],9:[.40,.28,.26],/* the wings catch more light than the side of the bridge */10:[.90,.86,.84],11:[.97,.955,.95]};
export function broadNose(g,[A,S_,B,P,U],kind,hp,W,T,ink,F0){const M=BROAD[kind],tris=[];for(const F of g.F.slice(F0)){const q=F.f.map(i=>g.px[i]);if(q.every(p=>p[2]>20))tris.push([q[0],q[1],q[2]],[q[0],q[2],q[3]])}
 /* the skin of this very head at a point: the foot of the nose lies on it, whatever the head */
 const skin=(X,Y)=>{let z=-1e9;for(const[a,b,c]of tris){const d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(d)<1e-6)continue;const u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d,v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d,t=1-u-v;if(Math.min(u,v,t)>-1e-4)z=Math.max(z,u*a[2]+v*b[2]+t*c[2])}return z};
 const V=(x,y,z,k)=>{const p=hp([x,y,z]),i=g.add(p,W);ink[i]=k;return i},on=(x,y,up=-.7,k=-.12)=>{const p=hp([x,y,0]),i=g.add([p[0],p[1],skin(p[0],p[1])+up],W);ink[i]=k;return i},foot=B[1]+M.drop,yt=foot-M.h-2.5,z=P[2]-M.flat,at=(x,y)=>{const p=hp([x,y,0]),q=hp([0,0,0])[2],k=hp([0,0,1])[2]-q;return(skin(p[0],p[1])-q)/k};
 const ym=lerp(U[1],yt,.52),zm=lerp(at(0,U[1]),z,.56),rows={};
 for(const s of[-1,1]){const w=M.wing,ya=foot-M.rise,zw=x=>at(x,foot-5);rows[s]={r:on(s*M.root,U[1]+3,.1,.05),R:on(s*(M.root+5),U[1]+9),m:V(s*M.mid,ym,zm,.05),K:on(s*(M.mid+6),ym+2),t:V(s*M.tip,yt,z-.6,.12),l:V(s*M.low,foot-3.5,z-1.6,.2),
   /* the wing: crease above, its round side, the foot and the nostril */c:on(s*(w-4),ya),o:on(s*w,foot-5.5,.2,.12),f:V(s*(w-4.2),foot-6,lerp(zw(w-4),z,M.out),.1),b:V(s*(w-5),foot-.5,lerp(zw(w-5),z,M.out*.75),.2),k:on(s*(w-4),foot+1.2),n:V(s*(M.low+.2),foot-.6,lerp(zw(M.low),z,.62),.1),h:on(s*M.low*.8,foot+1.6)}}
 const tip=V(0,lerp(yt,foot-3.5,.45),z,.2),L=rows[-1],R=rows[1],u=V(0,U[1],at(0,U[1])-.6,.05),put=(f,n,s)=>{const F=g.face(s<0?f:[...f].reverse(),'cabeza',{...T,z:'oreja',nose:n});F.chart='cabeza_f';F.uv=F.f.map(i=>g.px[i].slice(0,2))};
 put([L.r,L.m,R.m,R.r],3,-1);put([L.m,L.t,R.t,R.m],3,-1);put([L.t,tip,R.t,R.t],3,-1);put([L.t,L.l,tip,tip],3,-1);put([tip,R.l,R.t,R.t],3,-1);put([L.l,R.l,tip,tip],3,-1);
 for(const s of[-1,1]){const q=rows[s],side=s<0?5:8;/* side of the bridge */put([q.r,q.R,q.K,q.m],side,s);put([q.m,q.K,q.c,q.t],side,s);/* the wing */const w=s<0?10:11;put([q.t,q.c,q.f,q.f],w,s);put([q.c,q.o,q.f,q.f],w,s);put([q.f,q.o,q.b,q.b],side,s);put([q.t,q.f,q.b,q.l],w,s);/* under it */put([q.o,q.k,q.b,q.b],7,s);put([q.b,q.k,q.h,q.n],9,s);put([q.l,q.b,q.n,q.n],7,s)}
 put([L.l,L.n,R.n,R.l],6,-1);put([L.n,L.h,R.h,R.n],6,-1)}
