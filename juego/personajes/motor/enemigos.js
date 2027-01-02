// enemigos.js — the dead and the hungry: not peoples but a group of their own. They wear the bodies, the rig, the clothes and the armour of everyone else.
// With flesh (zombie, mummy, ghoul) only the paint changes, plus the little that changes the outline; the skeleton has a mesh of its own, made of bones.
import {Shape,H,FLOOR,lerpP} from './kit.js';
import {lerp,norm,sub,cross,mul,add} from './mesh.js';
import {fillAll,poly,line,tone} from './paint.js';
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const ENEMIES={
 zombi:{n:'Zombi',skin:'#9ca08d',eye:'#f1f1ea',stitch:'#15151a',shade:'#bcc4b4',skins:['#9ca08d','#8a9a7c','#8f9a9a','#a89f86','#7d8672']},
 momia:{n:'Momia',skin:'#dfc9a8',eye:'#f5a21a',slit:'#3a2a1c',shade:'#dccfb8',skins:['#dfc9a8','#e9dcc2','#c9b48e','#b3a58e','#a68f72']},
 ghoul:{n:'Ghoul',skin:'#a9a7b0',eye:'#f2e21c',claw:'#3a3a41',shade:'#c2c0cc',skins:['#a9a7b0','#94969f','#b3aca6','#8a8f8a','#7c7686']},
 esqueleto:{n:'Esqueleto',skin:'#efdfc4',eye:'#13f0fb',skins:['#efdfc4','#f3efe4','#d9c49c','#b9ab94','#6e6862']}};
export const ENEMY_LIST=Object.keys(ENEMIES);
export const enemyOf=s=>ENEMIES[s?.enemy?.type]?s.enemy.type:null;
// what the dead have for shade: no blood in it
export const enemyShade=s=>s?.enemy?ENEMIES[s.enemy.type]?.shade:undefined;
// one set of bones for all of them
export const BONE_BUILD='atletico';
const BALD={back:'calvo',fringe:'ninguno',sides:'ninguna',tied:'nada'};
// what the sheet is before it is completed: no race of its own, colours of its own, and the skeleton always the same size of bones
export function enemySheet(s){const t=enemyOf(s);if(!t)return s;const E=ENEMIES[t],o={...s,race:{type:'humano'},skin:s.skin||E.skin,face:{...s.face,eyeColor:s.face?.eyeColor||E.eye}};
 if(t=='esqueleto'){o.body={build:BONE_BUILD,...(s.body?.height!=null&&{height:s.body.height})};o.hair={...s.hair,...BALD};o.under={};o.swim={type:'ninguno'}}
 else if(t=='ghoul')o.body={...s.body,ear:'elfo'};
 if(t=='momia')o.hair={...s.hair,...BALD};else if(t!='esqueleto'&&!s.hair)o.hair={...BALD};return o}
export const enemyData=(s,col)=>{const t=enemyOf(s),E=ENEMIES[t];const g=s.enemy.rags;return{type:t,rags:g===0||g===1||g===2?g:2,...(E.stitch&&{stitch:col(s.enemy.stitch,E.stitch)}),...(E.slit&&{slit:E.slit}),...(E.claw&&{claw:col(s.enemy.claw,E.claw)})}};

// ---- zombie: paint on skin
const mir=(x,f)=>{f();x.save();x.scale(-1,1);f();x.restore()};
// a wound sewn with thick thread; the cross stitches lean a little, each one its own way
function sew(x,P,c,k=1){const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const T=L.at(-1),at=d=>{let i=1;while(i<P.length-1&&L[i]<d)i++;const t=(d-L[i-1])/(L[i]-L[i-1]||1);return[lerp(P[i-1][0],P[i][0],t),lerp(P[i-1][1],P[i][1],t),norm([P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],0])]};
 line(x,P,c,4.6*k);const n=Math.max(2,Math.round(T/(21*k)));for(let j=0;j<n;j++){const[a,b,u]=at((j+.5)/n*T),r=(j%2?9:11)*k,s=(j%3-1)*.22;const v=[-u[1]+u[0]*s,u[0]+u[1]*s];line(x,[[a-v[0]*r,b-v[1]*r],[a+v[0]*r,b+v[1]*r]],c,5*k)}}
const dark=(c,k=.72)=>tone(c,k,[.98,1.02,.97]);
export function enemySkin(X,x,k,zone){const t=enemyOf(X.s);if(t=='ghoul')return ghoulSkin(X,x,k,zone);if(t!='zombi')return;const{s,B}=X,c=s.skin,d=dark(c),e=s.enemy.stitch,T=B.D.torso,G=B.D.leg,A=B.D.arm,Y=T.map(r=>r[0]),W=T.map(r=>r[1]),fem=B.fem;
 if(zone=='cara'){if(k!='f')return;
  mir(x,()=>{/* sunken sockets and cheeks */poly(x,[[12,186],[26,174],[56,172],[78,186],[80,204],[66,220],[44,226],[24,220],[13,206]],dark(c,.84));poly(x,[[82,216],[66,232],[52,262],[66,258],[88,236]],dark(c,.84));line(x,[[20,236],[30,250],[30,262]],d,3)});
  sew(x,[[26,58],[22,82],[12,112]],e,.82);return}
 if(zone=='brazo'){x.save();/* right arm only */const p=lerpP(A[0],A[1],.25),q=lerpP(A[1],A[2],.1);sew(x,[[-p[2]-6,p[3]-112],[-lerp(p[2],q[0],.45),lerp(p[3],q[1],.5)-34]],e);/* the veins of the forearm */for(const m of[1,-1]){const a=lerpP(A[3],A[4],.4),b=lerpP(A[4],A[5],.7);line(x,[[m*(a[0]+a[2])/2,(a[1]+a[3])/2],[m*((b[0]+b[2])/2+6),(b[1]+b[3])/2-40],[m*(b[0]+b[2])/2,(b[1]+b[3])/2]],d,3)}x.restore();return}
 if(k=='s')return;const f=k=='f';
 if(f){mir(x,()=>{/* collar bones and the basket of the ribs */line(x,[[9,Y[0]+4],[W[1]*.45,Y[0]-4],[W[1]*.92,Y[0]-2]],d,4);
   if(!fem)poly(x,[[10,Y[2]+22],[W[2]*.55,Y[2]+26],[W[2]*.98,Y[2]-2],[W[2]*.86,Y[2]+26],[W[2]*.5,Y[2]+40],[10,Y[2]+32]],d);
   for(let i=0;i<3;i++){const y=lerp(Y[2]+(fem?62:50),Y[4]-4,i/2.6),a=W[3]*(.34+i*.10),b=W[3]*1.06;poly(x,[[a,y+9],[lerp(a,b,.5),y-1],[b,y-16],[b,y-7],[lerp(a,b,.5),y+7]],d)}
   poly(x,[[W[4]*.42,Y[4]-8],[W[4]*.62,Y[5]-20],[W[5]*.5,Y[5]+22],[W[4]*.36,Y[5]-6]],d)});line(x,[[0,Y[2]+20],[0,Y[5]-14]],d,3)}
 else{mir(x,()=>{poly(x,[[20,Y[1]+6],[W[2]*.66,Y[1]+2],[W[2]*.5,Y[2]+26],[26,Y[2]+10]],d);poly(x,[[6,Y[2]+20],[24,Y[4]-10],[6,Y[4]+20]],d)});for(let y=Y[1];y<Y[5];y+=26)line(x,[[-4,y],[4,y+5]],d,4)}
 /* the long seam: from the lower ribs on the right, across the chest and over the left shoulder to the shoulder blade */
 if(f)sew(x,[fem?[-W[4]*.74,Y[4]+14]:[-W[3]*.66,Y[3]+34],[-6,Y[2]+4],[W[1]*.62,Y[1]-8],[W[1]*.98,Y[0]-26]],e);else sew(x,[[W[1]*.98,Y[0]-26],[W[1]*.5,Y[1]-2],[6,Y[1]+34]],e);
 const o=G[0][0],i=G[0][2],y=lerp(G[0][1],G[1][1],.2);if(f)sew(x,[[-o-10,y+34],[-lerp(o,i,.35),y+6],[-i-12,y-12]],e);else sew(x,[[-o-10,y+34],[-lerp(o,i,.45),y+62]],e)}

// ---- ghoul: grey and starved, in hard planes
function ghoulSkin(X,x,k,zone){const{s,B}=X,c=s.skin,d=tone(c,.75,[.99,.99,1.03]),q=tone(c,.52,[.98,.98,1.05]),T=B.D.torso,A=B.D.arm,G=B.D.leg,Y=T.map(r=>r[0]),W=T.map(r=>r[1]),fem=B.fem;
 if(zone=='cara'){if(k!='f')return;mir(x,()=>{poly(x,[[8,190],[22,178],[54,172],[74,180],[86,196],[62,220],[30,220],[12,208]],d);/* hollow cheek */poly(x,[[76,222],[60,240],[46,266],[56,268],[68,250]],d);/* the frown */line(x,[[6,180],[10,192]],q,3);line(x,[[14,224],[30,234],[36,248]],q,3)});return}
 if(zone=='brazo'){mir(x,()=>{for(const m of[.25,.7]){const a=lerpP(A[3],A[4],.3),b=lerpP(A[4],A[5],.8);line(x,[[lerp(a[0],a[2],m),lerp(a[1],a[3],m)],[lerp(b[0],b[2],m),lerp(b[1],b[3],m)]],d,4)}});return}
 if(k=='s')return;if(k=='f'){mir(x,()=>{line(x,[[9,Y[0]+4],[W[1]*.45,Y[0]-5],[W[1]*.95,Y[0]-3]],q,4);poly(x,[[10,Y[0]+10],[W[1]*.5,Y[0]+2],[W[1]*.85,Y[0]+3],[W[1]*.5,Y[0]+15]],d);
   if(!fem)poly(x,[[8,Y[2]+20],[W[2]*.5,Y[2]+26],[W[2],Y[2]-8],[W[2]*.9,Y[2]+24],[W[2]*.5,Y[2]+44],[8,Y[2]+34]],d);
   /* the cage: each rib a wedge of shade with a firm line on top */
   const n=fem?3:4;for(let i=0;i<n;i++){const y=lerp(Y[2]+(fem?66:52),Y[4]+4,i/(n-.6)),a=W[3]*(.26+i*.09),b=W[3]*1.1,m=lerp(a,b,.5);poly(x,[[a,y+12],[m,y-1],[b,y-20],[b,y-7],[m,y+11],[a+6,y+17]],d);line(x,[[a,y+12],[m,y-1],[b,y-20]],q,4)}
   /* the belly falls in under them */poly(x,[[W[4]*.44,Y[4]-4],[W[4]*.9,Y[4]-22],[W[4]*1.1,Y[4]-10],[W[4]*1.1,Y[5]-26],[W[4]*.74,Y[5]-16],[W[4]*.6,Y[4]+26]],d);line(x,[[W[5]*.9,Y[5]-26],[W[5]*.5,Y[5]+8]],q,3.4);
   const K=G[2];poly(x,[[lerp(K[0],K[2],.2),K[1]-26],[lerp(K[0],K[2],.5),K[1]-38],[lerp(K[0],K[2],.8),K[1]-26],[lerp(K[0],K[2],.66),K[1]+22],[lerp(K[0],K[2],.34),K[1]+22]],d)});line(x,[[0,Y[1]-8],[0,Y[5]-10]],q,3)}
 else{mir(x,()=>{/* shoulder blades like wings, and the ribs of the back */poly(x,[[18,Y[1]-6],[W[1]*.8,Y[1]-22],[W[2]*.72,Y[2]+4],[W[2]*.42,Y[2]+44]],d);line(x,[[18,Y[1]-6],[W[2]*.42,Y[2]+44],[W[2]*.72,Y[2]+4]],q,3);for(let i=0;i<3;i++){const y=lerp(Y[2]+62,Y[4],i/2.4);poly(x,[[14,y],[W[3]*.6,y+6],[W[3]*1.05,y-8],[W[3]*1.05,y+2],[W[3]*.6,y+16],[14,y+8]],d)}});for(let y=Y[0];y<Y[5];y+=24)poly(x,[[-5,y],[5,y],[3.5,y+11],[-3.5,y+11]],q)}}
// claws on fingers and toes: curved, black, each one on its own bone. Gloves and shoes put them away
export function claws(X){const{s,B,flat,put,parts}=X,J=B.joints,g=new Shape('Garras',{layer:11,mat:'tela'});g.plain=1;flat('garra',s.enemy.claw,.4);
 if(!s.accessories.some(a=>/^(guantes|manoplas|guantelete|brazo_mec)/.test(a.type))&&!parts.some(p=>/Guantelete/.test(p.name)))for(const[S,m]of[['L',1],['R',-1]])for(const f of['Index','Middle','Ring','Pinky','Thumb']){const a=J['~'+f+'0'+S],b=J['~'+f+'1'+S];if(!a||!b)continue;const d=sub(b,a),L=Math.hypot(...d),u=mul(d,1/L),q=B.D.handStyle||{f:1,tip:1},e=q.f*(1+q.tip)/2*(B.fem?.94:1),at=k=>add(b,mul(u,L*k));
  const h=f=='Thumb'?[.26,.52,.84,1.16]:[.84,1.18,1.64,2.10];g.blade([{p:at(h[0]),w:5*e,t:4.8*e},{p:add(at(h[1]),[m*2,0,1]),w:4.4*e,t:4.2*e},{p:add(at(h[2]),[m*1,0,2]),w:2.9*e,t:2.8*e},{p:add(at(h[3]),[-m*9,2,3]),w:.4,t:.4}],(f=='Thumb'?f+'Tip':f+'End')+S,'garra',{side:[0,0,1]})}
 if(s.shoes.type=='descalzo'&&!X.cover.has('pie'))for(const m of[1,-1]){const S=m>0?'L':'R',P=B.part.px.filter(p=>p[0]*m>0&&p[1]>1368),zx=Math.max(...P.map(p=>p[2])),F=P.filter(p=>p[2]>zx-46),lo=Math.min(...F.map(p=>p[0]*m)),hi=Math.max(...F.map(p=>p[0]*m));
  for(let i=0;i<5;i++){const t=(i+.5)/5,x=lerp(lo,hi,.06+t*.88),w=(i?4.6:6.4)*(B.fem?.92:1),z=F.reduce((a,p)=>{const d=Math.abs(p[0]*m-x);return d<16?Math.max(a,p[2]-d*.5):a},zx-40);g.blade([{p:[m*x,1380,z-9],w,t:5},{p:[m*x,1377,z+5],w:w*.95,t:4.8},{p:[m*x,1384,z+17],w:w*.6,t:3},{p:[m*x,1394,z+25],w:.5,t:.5}],J['Toes'+S]?'Toes'+S:'Foot'+S,'garra')}}
 g.inkW=g.P.map(()=>.5);if(g.F.length)put(g)}

// ---- skeleton
// what sheets and joints give in sheet pixels; every bone is stiff and belongs to one joint
export function bones(X){const{s,B,paint,flat,put,cover}=X,c=s.skin,J=B.joints,seam=tone(c,.52,[1,.88,.76]),hole='#1f2a3a';
 flat('hueso',c,.35);flat('hueso2',tone(c,.92,[1,.97,.93]),.35);flat('hueco',hole,.3);flat('luz',s.face.eyeColor,.5);if(s.enemy.rags)for(const z of[...cover])cover.delete(z);flat('junta',tone(c,.62,[1,.9,.8]),.3);
 const P=(n,l=1)=>{const g=new Shape(n,{layer:l,mat:'hueso'});g.plain=1;g.inkColor=tone(c,.42,[1,.8,.68]);return g},both=f=>{f('L',1);f('R',-1)},AC=s.armor.chest,shut=!/^(ninguno|huesos|correas)$/.test(AC),low=shut&&/^(placas|malla|cuero|pieles|lamelar|exo)$/.test(s.armor.hips),hid=(...z)=>z.some(q=>cover.has(q)||shut&&/^(torso|alto|cintura)$/.test(q)||low&&q=='cadera');
 /* a closed breastplate has nothing inside but dark */if(shut||cover.has('torso')||cover.has('alto')){const g=new Shape('Hueco',{layer:1,mat:'hueso'}),ys=[346,372,420,480,550,610,...(low?[660,704]:[])];g.plain=1;const R=ys.map((y,i)=>g.ring(X.L.sect(y,i?-7:-10),X.L.wt(y)));g.loft(R,'hueco');g.cap(R[0],'hueco');g.cap(R.at(-1),'hueco',true);for(const F of g.F)F.tag={...F.tag,glow:1};put(g)}
 const bl=(g,Q,w,o={})=>g.blade(Q.map(([x,y,z,w,t])=>({p:[x,y,z],w,t:t??w})),w,o.c||'hueso',{sides:o.n||6,side:o.side||[1,0,0]}),sx=(m,Q)=>Q.map(q=>[q[0]*m,...q.slice(1)]),sin=Math.sin,cos=Math.cos;
 // -- skull: a round vault, sockets sunk in it, cheek bones, and a jaw apart
 {const g=P('Cráneo'),K=16,AN=[0,9,27,47,72,102,130,156,180],an=i=>(i>8?-AN[16-i]:AN[i])*Math.PI/180,Z0=-6,
   RW=[[117,28,24,-34],[130,46,46,-58],[148,57,58,-71],[170,62,64,-77],[188,61,69,-77],[206,58,64,-74],[225,53,61,-64],[238,42,52,-46]];
  const R=RW.map(([y,w,f,b])=>g.ring(Array.from({length:K},(_,i)=>{const a=an(i),e=v=>Math.sign(v)*Math.abs(v)**.84,q=cos(a);return[e(sin(a))*w,y,q>0?Z0+e(q)*(f-Z0):Z0+e(-q)*(b-Z0)]}),'Head')),px=i=>g.px[i],in_=(r,i)=>(i==1||i==2||i==K-2||i==K-3)&&(r==4||r==5);
  const top=g.add([0,111,-8],'Head');for(let i=0;i<K;i+=2)g.face([top,R[0][i],R[0][i+1],R[0][(i+2)%K]],'hueso');
  for(const i of[K-3,K-2,K-1,0,1,2,3]){const m=i>8?K-i:i,v=R[4][i];px(v)[2]+=m==0?-2:2;px(v)[1]+=m*1.2;fix(g,v)}for(const i of[0]){const v=R[5][i],u=R[6][i];px(v)[2]+=3;px(u)[2]+=5;fix(g,v);fix(g,u)}
  g.loft(R,'hueso',{skip:in_});g.cap(R.at(-1),'hueso2',true);
  for(const m of[1,-1]){const q=m>0?[1,2,3]:[K-1,K-2,K-3],rim=[[4,0],[4,1],[4,2],[5,2],[6,2],[6,1],[6,0],[5,0]].map(([r,i])=>R[r][q[i]]),C=[m*28.5,207,0];
   rim.forEach((v,k)=>{const p=px(v),a=-Math.PI*.75+k*Math.PI/4;p[0]=C[0]+m*cos(a)*22.5;p[1]=C[1]+sin(a)*19.5+(m*(p[0]-C[0])>8?1.5:0);fix(g,v)});
   const ins=(k,d)=>rim.map(v=>{const p=px(v);return g.add([lerp(C[0],p[0],k),lerp(C[1],p[1],k),p[2]-d],'Head')}),a=ins(.9,9),b=ins(.76,9.5),W=(A,B)=>{for(let i=0;i<8;i++){const j=(i+1)%8,f=[A[i],B[i],B[j],A[j]];g.face(m>0?f.reverse():f,'hueco')}};W(rim,a);W(a,b);const n0=g.F.length;g.cap(m>0?[...b].reverse():b,'luz');for(const F of g.F.slice(n0))F.tag={...F.tag,glow:1}}
  /* upper jaw with its teeth */const U=[-90,-60,-32,-10,10,32,60,90],rg=(g,y,w,f,wt,z=0)=>g.ring(U.map(a=>{const r=a*Math.PI/180;return[sin(r)*w,y+Math.abs(a)/90*z,-2+cos(r)**.85*(f+2)]}),wt);
  const up=[[224,44,58],[240,38,64],[258,34,62]].map(([y,w,f])=>rg(g,y,w,f,'Head'));g.loft(up,'maxilar');g.cap(up.at(-1),'hueco',true);
  const teeth=(x,y0,y1)=>{poly(x,[[-33,y0],[33,y0],[33,y1],[-33,y1]],tone(c,1.07,[1,1.01,1.05]));for(let a=-27;a<=27;a+=9)line(x,[[a,y0],[a,y1]],seam,1.7)};
  paint('maxilar',(x,k)=>{fillAll(x,c);if(k!='f')return;poly(x,[[0,213],[8,232],[3,237],[0,232],[-3,237],[-8,232]],hole);teeth(x,246,259);line(x,[[-34,246],[-16,244],[0,245],[16,244],[34,246]],seam,2)},2.4);
  /* the hole of the nose goes on above */bl(g,[[0,211,68,1.5,2],[0,222,69.5,5.5,2],[0,232,67.5,8,2]],'Head',{c:'hueco',n:4});
  both((S,m)=>{bl(g,sx(m,[[24,232,60,5,6],[42,232,50,8,7],[54,225,26,7,5],[59,219,0,5,4],[59,217,-16,4,4]]),'Head',{side:[0,1,0]})});g.box([0,243,24],[44,18,34],'Head','hueso2');put(g);
  const j=P('Mandíbula'),r=[rg(j,258,35,60,'Jaw',-1),rg(j,268,37,60,'Jaw',-2),rg(j,281,31,57,'Jaw',-6),rg(j,285,22,48,'Jaw',-8)];j.loft(r,'quijada');j.cap(r[0],'hueco');j.cap(r.at(-1),'hueso2',true);
  paint('quijada',(x,k)=>{fillAll(x,c);if(k!='f')return;teeth(x,256,267);line(x,[[-34,266],[0,268],[34,266]],seam,2);line(x,[[-34,258],[34,258]],seam,2.2)},2.4);
  both((S,m)=>bl(j,sx(m,[[52,220,-9,10,5],[49,240,-6,13,5],[42,262,2,15,6],[36,274,12,11,6]]),'Jaw',{side:[0,0,1]}));put(j);J.Jaw=[0,226,-8]}
 // -- spine
 const sz=y=>y<345?lerp(-20,-40,clamp((y-246)/90)):y<470?lerp(-40,-46,(y-345)/125):y<590?lerp(-46,-14,smooth_(0,1,(y-470)/120)):-14,sw=y=>y<290?{Neck:1}:y<345?{Neck:.4,Chest:.6}:y<520?'Chest':y<590?'Spine':'Hips';
 {const g=P('Columna'),V=[];for(let y=248;y<335;y+=18)V.push([y,17,15,13]);for(let y=343;y<520;y+=25)V.push([y,18,21,15]);for(let y=525;y<610;y+=27)V.push([y,21,23,18]);
  for(const[y,r,h,d]of V){if(y>335&&hid('torso','alto')&&y<520||y>=520&&hid('cintura','cadera'))continue;const w=sw(y),z=sz(y);g.box([0,y,z],[r*2,h,d*2],w,'hueso',{taper:.9});
   if(y<335)g.box([0,y+5,z-d-5],[9,9,14],w,'hueso2');else if(y<520){g.box([0,y+4,z-d-5],[11,h*.9,12],w,'hueso2')}else{g.box([0,y+4,z-d-7],[11,h*.9,16],w,'hueso2');both((S,m)=>g.box([m*(r+5),y-2,z-4],[13,10,10],w,'hueso2'))}}
  const core=[246,300,345,420,480,530,570,618].filter(y=>!(hid('torso','alto')&&y>345&&y<560)&&!(y>560&&hid('cintura','cadera')));if(core.length>1)g.blade(core.map(y=>({p:[0,y,sz(y)],w:13,t:10})),p=>sw(p[1]),'junta');put(g)}
 // -- ribs and breast bone
 if(!hid('torso','alto')){const g=P('Costillas'),N=6,W=[62,86,100,106,104,90],yb=[338,364,394,426,460,492],yo=[362,397,433,470,505,534],yf=[354,386,416,441,456,476],xf=[14,14,14,11,12,32],zf=[44,62,77,84,84,68];
  for(let i=0;i<N;i++)both((S,m)=>{const Q=[],b=4,f=i==5?3:4;for(let k=0;k<=b;k++){const q=k/b*Math.PI/2;Q.push([m*(15+(W[i]-15)*sin(q)**.8),lerp(yb[i],yo[i],(k/b)**1.25),k==0?-50:-4-62*cos(q)**.75,7.5,4.4])}for(let k=1;k<=f;k++){const v=k/f,q=v*Math.PI/2;Q.push([m*(xf[i]+(W[i]-xf[i])*Math.max(0,cos(q))**.8),yo[i]+(yf[i]-yo[i])*v**1.5+sin(v*Math.PI)*5,-4+(zf[i]+4)*sin(q)**.8,i>3&&k==f?5:8.6,4.4])}bl(g,Q,i<4?'Chest':{Chest:.7,Spine:.3},{n:4,side:[0,1,0]})});
  bl(g,[[0,326,42,15,7],[0,337,49,19,9],[0,364,62,15,9],[0,410,83,17,9],[0,440,93,15,8],[0,466,93,3,4]],'Chest');put(g)}
 if(!hid('torso','alto','hombro')){const g=P('Clavículas'),U=J.UpperArmL,w=S=>({Chest:.5,['Shoulder'+S]:.5});both((S,m)=>{const wt=p=>{const k=clamp((Math.abs(p[0])-20)/60);return k>.98?{['Shoulder'+S]:1}:{Chest:1-k,['Shoulder'+S]:k}};
   bl(g,sx(m,[[12,338,42,8,7],[40,338,36,6,6],[84,340,6,6,6],[U[0]-6,346,-20,7,7]]),wt,{side:[0,1,0]});
   const T=[[36,346],[58,342],[104,354],[108,366],[70,420],[56,434],[46,424],[38,380]],z=([x,y])=>-62-(y-334)*.1+Math.max(0,x-50)*.42,a=g.ring(T.map(p=>[m*p[0],p[1],z(p)-7]),w(S)),b=g.ring(T.map(p=>[m*p[0],p[1],z(p)+5]),w(S));g.solid(()=>{g.loft([a,b],'hueso');g.cap(a,'hueso',true);g.cap(b,'hueso')});
   bl(g,sx(m,[[40,354,-71,3,4],[78,352,-60,5,7],[U[0]-4,350,-32,7,7]]),w(S),{side:[0,1,0],c:'hueso2'})});put(g)}
 // -- pelvis: two wings that turn forward and meet, the sacrum between them
 if(!hid('cadera')){const g=P('Pelvis'),w='Hips',h=J.ThighL;both((S,m)=>{
   bl(g,sx(m,[[66,584,-16,20,7],[72,598,-12,40,10],[68,628,-8,45,11],[58,658,2,32,12],[46,682,12,22,12],[26,704,34,13,10],[3,714,43,11,9]]),w,{side:[.62*m,.1,-.78]});
   bl(g,sx(m,[[h[0]+2,686,-4,17,17],[h[0]+4,712,-4,20,18],[h[0]-6,740,-14,13,12],[32,752,0,10,9],[10,728,36,9,8]]),w,{side:[0,0,1]})});
  bl(g,[[0,606,-14,26,15],[0,620,-22,38,16],[0,646,-38,32,13],[0,680,-50,16,9],[0,704,-46,4,5]],w,{c:'hueso2'});put(g)}
 // -- arms
 both((S,m)=>{const g=P('Brazo de hueso '+S),p=k=>J[k+S],a=p('UpperArm'),b=p('Forearm'),h=p('Hand'),ax=norm(sub(h,b)),u=norm([ax[1],-ax[0],0]),on=(a,b,Q,w,k=0,z=0,o={})=>g.blade(Q.map(([t,r,q])=>{const p=lerpP(a,b,t);return{p:[p[0]+u[0]*k,p[1]+u[1]*k,p[2]+z],w:r,t:q??r}}),w,'hueso',{sides:6,side:u,...o});
  on(a,b,[[-.085,14,14],[-.03,25,22],[.1,26,23],[.2,19,18],[.32,14,13],[.72,13,12.5],[.84,18,14],[.92,24,16],[.985,19,14]],'UpperArm'+S);
  const F='Forearm'+S;on(b,h,[[.02,19,14],[.07,22,16],[.14,19,14],[.2,13,11]],F);on(b,h,[[.14,8.5,9],[.25,7.5,8],[.8,7,7.5],[.88,8,8]],F,9);on(b,h,[[.14,8.5,9],[.25,7.5,8],[.8,6.5,7],[.88,8,8]],F,-9,-2);on(b,h,[[.82,13,10],[.88,18,13],[.95,20,14],[.99,15,12]],F);
  put(g);if(s.accessories.some(q=>q.type=='manoplas'))return;
  const k=P('Mano de hueso '+S),H_='Hand'+S,n=p('Fingers'),wr=add(h,mul(ax,3)),at=(d,z,o=0)=>add(wr,[ax[0]*d+u[0]*o,ax[1]*d+u[1]*o,z]);/* wrist: two rows of little stones */for(const[d,z,w]of[[2,10,17],[2,-8,17],[13,15,15],[13,0,15],[13,-15,15]])k.box(at(d,z),[15,13,w],H_,'hueso2');
  const seg=(q,r,w0,w1,w)=>k.blade([{p:q,w:w0,t:w0},{p:lerpP(q,r,.5),w:w1*.76,t:w1*.76},{p:r,w:w1,t:w1}],w,'hueso',{side:u});
  ['Index','Middle','Ring','Pinky'].forEach(f=>{const a=J[f+S],b=J[f+'Tip'+S],e0=J[f+'End'+S],s0=at(20,(a[2]-n[2])*.75),d=norm(sub(e0,b)),e=add(e0,mul(d,12)),md=lerpP(b,e,.5);seg(s0,lerpP(s0,a,.94),6.4,7,H_);seg(a,lerpP(a,b,.93),6.8,6,f+S);seg(b,lerpP(b,md,.93),5.9,5.2,f+'Tip'+S);seg(md,e,5.2,3.4,f+'Tip'+S)});
  {const a=J['Thumb'+S],b=J['ThumbTip'+S],d=norm(sub(b,a)),e=add(b,mul(d,20));seg(at(4,13),lerpP(at(4,13),a,.96),6.6,7,H_);seg(a,lerpP(a,b,.94),7,6.2,'Thumb'+S);seg(b,e,6,3.8,'ThumbTip'+S)}put(k)});
 // -- legs
 both((S,m)=>{const g=P('Pierna de hueso '+S),t=J['Thigh'+S],n=J['Shin'+S],a=J['Foot'+S],x=n[0],TH='Thigh'+S,SH='Shin'+S,FT='Foot'+S,hx=t[0]+m*29;
  if(!cover.has('pierna0')){bl(g,[[t[0]-m*2,712,0,15,15],[t[0]+m*14,712,-2,13,13],[hx,722,-5,18,15]],TH,{side:[0,1,0]});
   bl(g,[[hx,700,-6,16,13],[hx,712,-6,27,20],[hx-m*1,736,-5,27,20],[hx-m*4,760,-3,18,17],[lerp(hx,x,.4),830,3,16,16],[lerp(hx,x,.8),916,6,17,16],[x+m*2,942,4,25,20],[x,962,2,35,26],[x,982,-2,35,26],[x,992,-4,27,22]],TH)}
  if(!cover.has('pierna2')){g.disc([x,975,31],20,20,15,TH,'hueso',{n:6,bevel:.68})}
  if(!cover.has('pierna3')&&!cover.has('pierna4')){const f=a[0];bl(g,[[x,999,-3,28,22],[x,1008,-4,34,25],[x,1024,-5,32,24],[x-m*2,1050,-6,21,19],[lerp(x,f,.5)-m*3,1130,-12,17,17],[f-m*3,1220,-18,15,14],[f-m*2,1252,-20,20,17],[f-m*1,1272,-20,28,20],[f-m*1,1290,-19,23,18]],SH);
   bl(g,[[x+m*27,1024,-16,7,7],[x+m*38,1056,-22,9,10],[x+m*34,1120,-26,7.5,8],[f+m*24,1210,-27,7,7.5],[f+m*23,1262,-25,10,10],[f+m*21,1294,-22,9,10]],SH,{c:'hueso2'})}
  put(g);if(cover.has('pie')||s.shoes.type!='descalzo')return;const k=P('Pie de hueso '+S),f=a[0];
  /* heel, ankle and arch in one piece, five rays from it */bl(k,[[f,1292,-20,17,15],[f,1310,-22,21,20],[f,1326,-26,20,23]],FT);bl(k,[[f,1362,-68,11,15],[f,1365,-58,18,27],[f,1362,-38,21,32],[f,1350,-16,20,28],[f+m*1,1343,8,22,21],[f+m*3,1348,28,26,14]],FT,{c:'hueso2'});
  for(let i=0;i<5;i++){const q=i-2,r=i?6.8:8.8,b0=[f+m*(q*8.4+2),1338+Math.abs(q)*2,14],b1=[f+m*(q*13.4+3),1374+(i?2:0),66-i*3],l=[44,46,42,36,29][i],e=[b1[0]+m*q*1.5,1390,b1[2]+l],md=[lerp(b1[0],e[0],.5),1381,lerp(b1[2],e[2],.5)],T='Toes'+S,z=(a,b,w0,w1,w)=>k.blade([{p:a,w:w0,t:w0},{p:lerpP(a,b,.5),w:w1*.84,t:w1*.84},{p:b,w:w1,t:w1}],w,'hueso',{side:[1,0,0]});z(b0,lerpP(b0,b1,.95),r*.9,r,FT);z(b1,lerpP(b1,md,.93),r,r*.9,T);z(md,e,r*.9,r*.62,T)}put(k)});
}
const smooth_=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)},hpk=hp=>hp([1,0,0])[0]-hp([0,0,0])[0],fix=(g,v)=>{const p=g.px[v];g.P[v]=[p[0]/H,(FLOOR-p[1])/H,p[2]/H]};

// bones are thinner than flesh: sleeves, greaves and trousers close around them, and keep the size of wrist, ankle and shoulder
export function thin(B){const sh=(R,k)=>{const c=R.reduce((a,p)=>a.map((v,j)=>v+p[j]/R.length),[0,0,0]);R.forEach(p=>{p[0]=lerp(c[0],p[0],k);p[2]=lerp(c[2],p[2],k)})};for(const q of'LR'){B.rows.arm[q].forEach((R,i)=>sh(R,[1,.92,.88,.88,.88,.92][i]??1));B.rows.leg[q].forEach((R,i)=>sh(R,[1,.9,.88,.86,.84,.95][i]??1))}}

// bones nobody can see are not drawn: what closes around a limb on every side, or around the skull, takes them away. Measured on the pieces as they are built
const LIMB=[['UpperArm','Forearm','Brazo de hueso '],['Forearm','Hand','Brazo de hueso '],['Thigh','Shin','Pierna de hueso '],['Shin','Foot','Pierna de hueso ']],NB=24,NA=10;
export function tuck(parts,J,holes=[]){const bone=p=>/hueso|^(Cráneo|Mandíbula|Columna|Costillas|Clavículas|Pelvis|Hueco)/i.test(p.name),on=(p,f,w)=>f.every(v=>(p.W[v]?.[w]||0)>.45);
 const worn=parts.filter(p=>p.px&&!bone(p)&&/^(tela|metal|cuero|piel)$/.test(p.mat||'tela'));
 for(const S of'LR')for(const[a,b,name]of LIMB){const G=parts.find(p=>p.name==name+S);if(!G)continue;const A=J[a+S],B=J[b+S],d=sub(B,A),L=Math.hypot(...d),n=d.map(v=>v/L),u=norm([n[1],-n[0],0]),v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],see=p=>{const q=sub(p,A),x=q[0]*u[0]+q[1]*u[1]+q[2]*u[2],y=q[0]*v[0]+q[1]*v[1]+q[2]*v[2];return[(q[0]*n[0]+q[1]*n[1]+q[2]*n[2])/L,Math.atan2(y,x),Math.hypot(x,y)]};
  const M=Array.from({length:NB},()=>new Set());for(const p of worn)for(const F of p.F){if(!on(p,F.f,a+S))continue;const Q=F.f.map(i=>p.px[i]);for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){const s=i/6,t=j/6,[h,g,r]=see([0,1,2].map(k=>(Q[0][k]*(1-s)+Q[1][k]*s)*(1-t)+(Q[3][k]*(1-s)+Q[2][k]*s)*t)),c=Math.floor(h*NB);if(c>=0&&c<NB&&r>7)M[c].add(Math.floor((g+Math.PI)/TAU*NA)%NA)}}
  const shut=M.map(m=>m.size>=NA),ok=(h0,h1)=>{const i=Math.floor(h0*NB)-1,j=Math.floor(h1*NB)+1;for(let c=i;c<=j;c++)if(!shut[clamp(c,0,NB-1)])return false;return true};
  G.F=G.F.filter(F=>{if(!on(G,F.f,a+S))return true;const h=F.f.map(i=>see(G.px[i])[0]);return!ok(Math.min(...h),Math.max(...h))})}
 /* the trunk: by height and by side; around a hole the bones stay */{const Y0=326,YN=26,DY=16,AN_=14,M=new Set(),T=w=>(w.Chest||0)+(w.Spine||0)+(w.Hips||0)+(w.ShoulderL||0)+(w.ShoulderR||0)+(w.HipL||0)+(w.HipR||0)+(w.ThighL||0)+(w.ThighR||0)+(w.UpperArmL||0)*.6+(w.UpperArmR||0)*.6,bin=p=>[Math.floor((p[1]-Y0)/DY),Math.floor((Math.atan2(p[0],p[2]+5)+Math.PI)/TAU*AN_)%AN_];
  for(const p of worn)for(const F of p.F){if(!F.f.every(i=>T(p.W[i])>.5))continue;const Q=F.f.map(i=>p.px[i]);for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){const s=i/6,t=j/6,[y,a]=bin([0,1,2].map(k=>(Q[0][k]*(1-s)+Q[1][k]*s)*(1-t)+(Q[3][k]*(1-s)+Q[2][k]*s)*t));M.add(y*99+a)}}
  const near=p=>holes.some(h=>Math.hypot(h[0]-p[0],h[1]-p[1])<54&&(h[2]>0)==(p[2]>-12)),shut=p=>{const[y,a]=bin(p);for(const d of[-1,0,1])for(const e of[-1,0,1])if(!M.has((y+d)*99+(a+e+AN_)%AN_))return false;return true};
  for(const G of parts)if(/^(Columna|Costillas|Clavículas|Pelvis)$/.test(G.name))G.F=G.F.filter(F=>{const Q=F.f.map(i=>G.px[i]);return Q.some(near)||!Q.every(shut)})}
 /* the vault of the skull under a helmet */const C=parts.find(p=>p.name=='Cráneo');if(!C)return;const top=Math.min(...C.px.map(p=>p[1])),O=[0,top+95,-20],NE=9,hit=new Set(),dir=p=>{const q=sub(p,O),r=Math.hypot(...q);return[Math.floor((Math.atan2(q[2],q[0])+Math.PI)/TAU*16)%16,Math.floor((q[1]/r+1)/2*NE),r]};
 for(const p of worn)for(const F of p.F){if(!on(p,F.f,'Head'))continue;const Q=F.f.map(i=>p.px[i]);for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){const s=i/8,t=j/8,[a,e,r]=dir([0,1,2].map(k=>(Q[0][k]*(1-s)+Q[1][k]*s)*(1-t)+(Q[3][k]*(1-s)+Q[2][k]*s)*t));if(r>50)hit.add(a+'_'+e)}}
 C.F=C.F.filter(F=>!F.f.every(i=>{const[a,e]=dir(C.px[i]);if(C.px[i][1]>top+95)return false;for(const x of[-1,0,1])for(const y of[0,1])if(!hit.has((a+x+16)%16+'_'+Math.max(0,e+y)))return false;return true}))}

// how each one comes when it is picked: a grown body, its own colours, a tired face; the skeleton already in armour. What can be taken off is the user's
export function enemyStart(t,s,w){const c=JSON.parse(JSON.stringify(s)),fem=w?w=='m':/^(delgada|esbelta|atleta|reloj|curvy|voluptuosa|esbelta_joven|voluptuosa_adulta)$/.test(c.body?.build),was=ENEMIES[c.enemy?.type],E=ENEMIES[t],none=k=>({...c[k],type:'ninguno'});
 const o={...c,enemy:{type:t,rags:c.enemy?.rags??2},race:{type:'humano'},skin:was&&w?c.skin:E.skin,face:{...c.face,eyeColor:was&&w?c.face.eyeColor:E.eye}};
 if(t=='esqueleto')return{...o,top:none('top'),vest:none('vest'),outer:none('outer'),dress:none('dress'),waist:none('waist'),legwear:none('legwear'),bottom:{...c.bottom,type:'recto',color:'#4a4238'},accessories:[],shoes:{...c.shoes,type:'bota_medieval'},armor:{...c.armor,helmet:'nasal',chest:'placas',shoulders:'placas',arms:'placas',legs:'placas',hips:'placas'}};
 const adult=!/^(nino|adolescente|delgado|fuerte)$/.test(c.body?.build)&&(fem==/^(delgada|esbelta|atleta|reloj|curvy|voluptuosa|esbelta_joven|voluptuosa_adulta)$/.test(c.body.build));
 return{...o,body:{...(adult?c.body:{build:fem?'esbelta':'esbelto'}),...(t=='ghoul'&&!was&&{waist:.90,arms:.88,legs:.92,hands:1.1})},...(t=='ghoul'&&/^(ninguno)$/.test(c.bottom?.type||'ninguno')&&{bottom:{...c.bottom,type:'short',color:'#55555f'}}),face:{...o.face,...(t=='ghoul'?{eyes:'filoso',brows:'filoso',mouth:'abierta'}:t=='momia'?{eyes:'filoso',brows:'filoso',mouth:'ninguna'}:{eyes:'triste',brows:'triste',mouth:'seria'}),expression:'neutral',blush:false},hair:{...c.hair,...BALD}}}
