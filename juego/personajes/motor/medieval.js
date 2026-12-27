// medieval.js — the layers a medieval wardrobe is made of. Under the armour: doublet, jerkin, long sleeveless tunic.
// Over it: surcoats, sash, hanging cloth, mantles. Every "over" piece measures what is already worn, so it lies on plate, mail or a bare shirt alike.
import {Shape} from './kit.js';
import {clamp,lerp,smooth} from './mesh.js';
import {tools} from './uniform.js';
import {surface,mantle} from './armor.js';
import * as D from './paint.js';
const{poly,line,mir,fillAll,seam,shadow,tone,INK}=D,TAU=2*Math.PI,RAD=Math.PI/180;
export const UNDERCOATS=['jubon','coleto','sobretunica'];
export const OVER=['ninguno','sobrevesta','sobrevesta_corta','medio_manto','banda','faldon','esclavina','cuello_piel'];
export const EMBLEMS=['ninguno','rombo','estrella','cruz','banda','sol','torre','hoja'];
const dot=(x,p,r,c)=>{x.beginPath();x.arc(p[0],p[1],r,0,7);x.fillStyle=c;x.fill();x.lineWidth=2.4;x.strokeStyle=INK;x.stroke()};
const print=(x,o,box)=>{if(o.pattern&&o.pattern!='liso')D.pattern(x,o.pattern,o.color2,box,1,o.color)};
const star=(x,X,Y,r,c,n=8,q=.5)=>{const P=Array.from({length:n*2},(_,i)=>{const a=i*Math.PI/n,k=i%2?r*q:r;return[X+Math.sin(a)*k,Y-Math.cos(a)*k]});poly(x,P,c);line(x,[...P,P[0]],INK,3)};
const both=f=>{f(1);f(-1)};
// farthest reach of what is worn, by angle and height
const NOT=/Hombreras|Capa|capa|Capucha|Mochila|Bolsa|bolsa|Carcaj|Adorno de hombreras/;
export function reach(X){const P=[];for(const p of X.parts){if(NOT.test(p.name))continue;p.px.forEach((q,i)=>{const w=p.W[i];if(Object.keys(w).some(k=>/Arm|Hand|Finger|Thumb|Head|Hair|Tail|Wing/i.test(k)&&w[k]>.3))return;P.push([Math.atan2(q[0],q[2]),q[1],Math.hypot(q[0],q[2])])});
  // skirts have few rows: points along their folds too
  if(/^(Falda|Vestido|Sobrefalda|Enagua)/.test(p.name))for(const F of p.F)if(!F.tag?.inside&&!F.tag?.rim){const a=p.px[F.f[0]],b=p.px[F.f[1]];for(const t of[.25,.5,.75]){const q=a.map((v,i)=>lerp(v,b[i],t));P.push([Math.atan2(q[0],q[2]),q[1],Math.hypot(q[0],q[2])])}}}
 return(y,an,h=34,w=.26)=>{let r=0;for(const q of P)if(q[2]>r&&Math.abs(q[1]-y)<h){let d=Math.abs(q[0]-an)%TAU;d=Math.min(d,TAU-d);if(d<w)r=q[2]}return r}}
function emblem(x,t,X0,Y0,r,c,c2){const P=(p,f)=>{poly(x,p,f);line(x,[...p,p[0]],INK,3)},at=l=>l.map(([a,b])=>[X0+a*r,Y0+b*r]);
 if(t=='rombo'){P(at([[0,-1],[.72,0],[0,1],[-.72,0]]),c);poly(x,at([[0,-.5],[.36,0],[0,.5],[-.36,0]]),c2)}
 if(t=='estrella')star(x,X0,Y0,r,c,8,.5);
 if(t=='cruz')P(at([[-.24,-1],[.24,-1],[.24,-.24],[1,-.24],[1,.24],[.24,.24],[.24,1],[-.24,1],[-.24,.24],[-1,.24],[-1,-.24],[-.24,-.24]]),c);
 if(t=='banda')P(at([[-1.5,-1.3],[-.9,-1.3],[1.5,1.3],[.9,1.3]]),c);
 if(t=='sol'){for(let i=0;i<8;i++){const a=i*TAU/8,u=Math.sin(a),v=Math.cos(a);P(at([[u*.5-v*.18,v*.5+u*.18],[u*1.05,v*1.05],[u*.5+v*.18,v*.5-u*.18]]),c)}dot(x,[X0,Y0],r*.46,c)}
 if(t=='torre'){P(at([[-.6,1],[-.6,-.5],[-.78,-.5],[-.78,-1],[-.42,-1],[-.42,-.74],[-.18,-.74],[-.18,-1],[.18,-1],[.18,-.74],[.42,-.74],[.42,-1],[.78,-1],[.78,-.5],[.6,-.5],[.6,1]]),c);poly(x,at([[-.2,1],[-.2,.35],[0,.12],[.2,.35],[.2,1]]),c2)}
 if(t=='hoja'){P(at([[0,-1],[.42,-.4],[.56,.1],[.3,.55],[0,.75],[-.3,.55],[-.56,.1],[-.42,-.4]]),c);line(x,at([[0,-.7],[0,1.05]]),c2,4);both(m=>{for(const q of[-.2,.18])line(x,at([[0,q+.2],[m*.34,q-.06]]),c2,3)})}}

// ---- between shirt and armour
export function undercoat(X){const{s,B,L,Y,paint,flat,put,cover}=X,v=s.vest,t=v.type,c=v.color,c2=v.color2,T=B.D.torso,W=B.D.neck[0],long=t=='sobretunica',jub=t=='jubon',{wt}=tools(X),hem=long?Y[5]+6:Y[5]+(jub?20:34),e=jub?9:10,under=s.top.type=='ninguno'?s.skin:s.top.color,vy=jub?Y[0]+4:long?Y[1]+24:Y[2]+40;
 paint('jubon',(x,k)=>{fillAll(x,c);print(x,v,[-420,260,840,1160]);const f=k=='f';
  if(jub){for(let q=-900;q<900;q+=40){line(x,[[q,280],[q+300,700]],seam(c),2.2);line(x,[[q+300,280],[q,700]],seam(c),2.2)}line(x,[[-300,Y[4]+6],[300,Y[4]+6]],INK,4);for(let q=-260;q<=260;q+=38)line(x,[[q,Y[4]+8],[q*1.06,hem+30]],INK,3);if(f){line(x,[[0,280],[0,hem+30]],INK,3.4);for(let y=Y[0]+8;y<hem;y+=23)dot(x,[7,y],5,c2)}}
  if(t=='coleto'){if(f){const n=[[-W*.8,290],[W*.8,290],[W*.9,Y[0]-8],[15,vy],[0,vy+10],[-15,vy],[-W*.9,Y[0]-8]];poly(x,n,under);mir(x,()=>{line(x,[[W*.8,290],[W*.9,Y[0]-8],[15,vy],[0,vy+10]],tone(c,.6),11);line(x,[[W*.8,290],[W*.9,Y[0]-8],[15,vy],[0,vy+10]],INK,3)});line(x,[[0,vy+8],[0,hem+30]],INK,3);for(let i=0;i<5;i++){const u=i/5,y=lerp(Y[0]+16,vy-4,u),w=lerp(W*.86,20,u);line(x,[[-w,y],[w*.7,y+16]],c2,4);line(x,[[w,y],[-w*.7,y+16]],c2,4)}}
   mir(x,()=>{line(x,[[T[2][1]*.7,Y[0]],[T[3][1]*.66,Y[3]],[T[4][1]*.7,hem+20]],INK,3);line(x,[[T[2][1]*.7-7,Y[0]],[T[3][1]*.66-7,Y[3]],[T[4][1]*.7-7,hem+20]],tone(c,1.35),2.2)});line(x,[[-300,hem-9],[300,hem-9]],tone(c,.66),7)}
  if(long){if(f){poly(x,[[-W*.8,290],[W*.8,290],[W*.7,Y[0]],[0,vy],[-W*.7,Y[0]]],under);mir(x,()=>{line(x,[[W*.8,290],[W*.7,Y[0]],[0,vy]],c2,11);line(x,[[W*.8+7,290],[W*.7+7,Y[0]+3],[0,vy+9]],INK,3)})}mir(x,()=>{line(x,[[46,Y[4]+30],[64,1000]],shadow(c),5);line(x,[[110,Y[5]],[150,1000]],seam(c),3)})}},1);
 const g=L.top('Chaleco',{layer:3,e,neckE:6,chart:'jubon',hem,flare:jub?11:long?0:7,point:jub?6:0,sleeve:'ninguna'});put(g);if(cover)cover.add('torso');
 if(jub){flat('jub_cuello',tone(c,.86),.4);const k=new Shape('Cuello del jubón',{layer:4});L.collar(k,296,330,9,15,'jub_cuello',{dip:3});put(k.hem(4))}
 if(long)skirts(X,{name:'Faldón de túnica',chart:'jubon',y0:hem-12,y1:lerp(930,1000,.5),e:e-1,arcs:[[-84,84],[96,264]],flare:15,layer:3,edge:c2});return wt}
// hanging cloth in panels that clears the legs and everything worn below
export function skirts(X,o){const{L,Y,put,strip}=X,N0=o.n||7,M=o.rows||5,far=reach(X),g=new Shape(o.name,{layer:o.layer||6,mat:o.mat||'tela'});if(!o.lining)strip(o.name+' orilla',x=>{x.fillStyle=o.edge;x.fillRect(0,0,1,1)},2,1);
 const C=new Map(),clear=y=>{const k=Math.round(y/12)*12;if(!C.has(k))C.set(k,L.clear(k-60,k+60,o.e+4));return C.get(k)};
 for(const arc of o.arcs){const R=[],N=arc[2]||N0;for(let r=0;r<=M;r++){const q=r/M,[a,b]=o.cut?o.cut(q,arc):arc;R.push(g.ring(Array.from({length:N+1},(_,i)=>{const an=lerp(a,b,i/N)*RAD,y=lerp(o.y0,o.y1,q)+(o.drop?o.drop(an,q,i):0),lim=y>Y[5]?clear(y):null,p=L.at(L.sect(clamp(y,Y[0],Y[6]),o.e),an),l=Math.hypot(p[0],p[2])||1,m=Math.max(l,lim?lim(p[0],p[2]):0,far(y,Math.atan2(p[0],p[2]),46,.34)+(o.gap||6))+q*(typeof o.flare=='function'?o.flare(an,q):o.flare)+(i%2?4:-4)*(o.fold??1)*q;return[p[0]*m/l,y+(r==M&&o.zig?(i%2?o.zig:-o.zig):0),p[2]*m/l]}),o.w||(r?L.hang(.8):L.wt(Math.min(o.y0,Y[5])))))}g.loft(R,o.strip?null:o.chart,{open:true,strip:o.strip&&o.chart})}put(g.line(5,o.lining||o.name+' orilla'));return g}

// ---- over everything but the shoulder plates and the cloak
export function over(X){const o=X.s.over,t=o.type;if(!t||t=='ninguno')return;const{s,B,L,Y,paint,flat,strip,put}=X,c=o.color,c2=o.color2,c3=o.color3,T=B.D.torso,W=B.D.neck[0],far=reach(X),{wt}=tools(X),plate=s.armor.chest!='ninguno';
 // point on the outside of everything, e units away
 const at=(y,an,e)=>{const p=L.at(L.sect(clamp(y,Y[0],Y[6]),e+6),an),l=Math.hypot(p[0],p[2])||1,m=Math.max(l,far(y,an)+e);return[p[0]*m/l,y,p[2]*m/l]};
 if(/^sobrevesta/.test(t)){const short=t!='sobrevesta',e=plate?22:14,hem=Y[5]+4;
  paint('sobrevesta',(x,k)=>{fillAll(x,c);print(x,o,[-420,260,840,1160]);const f=k=='f';
   if(f){const n=[[-W*.95,290],[W*.95,290],[W*.8,Y[0]+6],[0,Y[1]+10],[-W*.8,Y[0]+6]];poly(x,n,plate?s.armor.color:s.top.type=='ninguno'?tone(c,.6):s.top.color);mir(x,()=>{line(x,[[W*.95,290],[W*.8,Y[0]+6],[0,Y[1]+10]],c2,12);line(x,[[W*.95+8,290],[W*.8+8,Y[0]+9],[0,Y[1]+19]],INK,3)})}
   if(k!='s'&&o.emblem!='ninguno')emblem(x,o.emblem,0,f?Y[2]+30:Y[2]+4,f?40:46,c3,c);mir(x,()=>{line(x,[[60,Y[5]],[86,1080]],shadow(c),5);line(x,[[22,Y[5]+20],[30,1080]],seam(c),3)})},1);
  put(L.top('Sobrevesta',{layer:6,e,neckE:plate?11:7,chart:'sobrevesta',hem,flare:0,sleeve:'ninguna'}));
  const g=X.parts.at(-1);g.px.forEach((q,i)=>{if(q[1]<Y[1]+20)return;const a=Math.atan2(q[0],q[2]),l=Math.hypot(q[0],q[2]),m=far(q[1],a)+5;if(l<m){g.px[i]=[q[0]*m/l,q[1],q[2]*m/l];const H=X.unit;g.P[i]=[g.px[i][0]/H[0],(H[1]-g.px[i][1])/H[0],g.px[i][2]/H[0]]}});
  skirts(X,{name:'Faldas de sobrevesta',chart:'sobrevesta',y0:Y[5]-10,y1:short?890:1040,e:e-2,arcs:[[-70,70],[110,250]],flare:short?10:18,layer:5,edge:c2,zig:o.hem=='picos'?16:0});
  flat('sv_cinto',tone(s.waist.color||'#4a3020',1),.3);strip('sv_cinto',x=>{x.fillStyle=o.belt;x.fillRect(0,0,1,1);line(x,[[0,.12],[1,.12]],INK,.07);line(x,[[0,.88],[1,.88]],INK,.07)},4,1);
  const b=new Shape('Cinto de sobrevesta',{layer:7}),far2=reach(X),yb=Y[4]+2,rg=y=>b.ring(Array.from({length:16},(_,i)=>{const an=i/16*TAU,p=L.at(L.sect(y,e),an),l=Math.hypot(p[0],p[2]),m=Math.max(l,far2(yb+11,an,26))+4;return[p[0]*m/l,y,p[2]*m/l]}),p=>L.wt(p[1]));b.loft([rg(yb),rg(yb+22)],null,{strip:'sv_cinto'});b.hem(4);flat('sv_hebilla',c3,.3);const q=Math.max(...b.px.filter(p=>Math.abs(p[0])<20).map(p=>p[2]));b.disc([0,yb+11,q+3],17,15,7,wt([0,yb+11]),'sv_hebilla',{n:4,bevel:.75});put(b)}
 if(t=='banda'){// broad sash from one shoulder to the other hip, with its knot and tails
  paint('banda',x=>{fillAll(x,c);print(x,o,[-420,260,840,1160])},.8);strip('banda',x=>{x.fillStyle=c;x.fillRect(0,0,1,1);for(const v of[.12,.88])line(x,[[0,v],[1,v]],c2,.1);line(x,[[0,.5],[1,.5]],seam(c),.04)},4,1);
  const wd0=o.ancho>30,g=new Shape('Banda',{layer:7}),N=22,m=o.side=='derecho'?-1:1,C=[];for(let i=0;i<N;i++){const a=i/N*TAU,h=(1-Math.cos(a+Math.PI/2*-1))/2;/* highest over one shoulder, lowest at the other hip */const top=(1+Math.sin(a))/2;C.push([a*m,lerp(Y[5]-6,Y[0]+4,smooth(0,1,top))])}
  // the width lies across the way the sash runs, so it stays broad on the slope and over the shoulder
  const row=d=>g.ring(C.map(([a,y],i)=>{const[a0,y0]=C[(i+N-1)%N],[a1,y1]=C[(i+1)%N];let da=(a1-a0);if(Math.abs(da)>Math.PI)da-=Math.sign(da)*TAU;const u=da*105,v=y1-y0,l=Math.hypot(u,v)||1,aa=a-m*v/l*d/105*m,yy=y+Math.abs(u)/l*d,p=at(clamp(yy,Y[0]-4,Y[6]),aa,plate?10:wd0?11:6);if(yy<Y[1]){const k=smooth(Y[1],Y[0],yy);p[1]=lerp(yy,Math.min(yy,B.D.cap[1]-(plate?16:9)),k)}return p}),p=>wt(p));const wd=o.ancho||27,R=(wd>30?[-1,-.5,0,.5,1]:[-1,0,1]).map(q=>row(q*wd));g.loft(R,null,{strip:'banda',flip:m<0});g.hem(5);put(g);
  const z=at(Y[5]-6,-m*1.25,9),h=new Shape('Nudo de la banda',{layer:7});h.disc(z,16,16,14,wt(z),'banda',{n:6,bevel:.7});both(q=>h.blade([{p:z,w:11,t:5},{p:[z[0]-m*(8+q*4),z[1]+70,z[2]+q*16],w:17,t:4},{p:[z[0]-m*(14+q*8),z[1]+148,z[2]+q*26],w:20,t:3}],L.hang(.8),'banda',{side:[.3,0,1]}));put(h)}
 if(t=='faldon'){paint('faldon',(x,k)=>{fillAll(x,c);print(x,o,[-420,260,840,1160]);const y=1010;line(x,[[-300,y+14],[300,y+14]],c2,20);line(x,[[-300,y]],INK,3);if(k!='s'&&o.emblem!='ninguno')emblem(x,o.emblem,0,900,34,c3,c)},1);
  skirts(X,{name:'Faldón',chart:'faldon',y0:Y[5]-14,y1:1030,e:13,arcs:[[-30,30],[150,210]],n:4,flare:14,layer:6,edge:c2,zig:o.hem=='picos'?14:0});strip('fd_cinto',x=>{x.fillStyle=o.belt;x.fillRect(0,0,1,1);line(x,[[0,.12],[1,.12]],INK,.07);line(x,[[0,.88],[1,.88]],INK,.07)},4,1);
  const b=new Shape('Cinto del faldón',{layer:7}),far2=reach(X),y=Y[5]-24,rg=y=>b.ring(Array.from({length:16},(_,i)=>{const an=i/16*TAU,p=L.at(L.sect(y,14),an),l=Math.hypot(p[0],p[2]),m=Math.max(l,far2(y,an,30)+4);return[p[0]*m/l,y,p[2]*m/l]}),p=>L.wt(p[1]));b.loft([rg(y),rg(y+24)],null,{strip:'fd_cinto'});flat('fd_hebilla',c3,.3);const q=Math.max(...b.px.filter(p=>Math.abs(p[0])<20).map(p=>p[2]));b.hem(4).disc([0,y+12,q+4],17,16,8,wt([0,y]),'fd_hebilla',{n:6,bevel:.75});put(b)}
 if(/esclavina|cuello_piel|medio_manto/.test(t)){const fur=t=='cuello_piel',e=plate?11:3;paint('esclavina',(x,k)=>{if(fur)surface('pieles',{color:c,color2:c2,color3:c3})(x);else{fillAll(x,c);print(x,o,[-420,260,840,1160]);mir(x,()=>{line(x,[[60,330],[120,470]],shadow(c),4);line(x,[[20,330],[36,470]],seam(c),3)})}},.9);strip('escl_forro',x=>{x.fillStyle=fur?c:c2;x.fillRect(0,0,1,1)},2,1);
  const g=mantle(X,'esclavina',{e,k:fur?.86:1,zig:fur||o.hem=='picos'?11:0,name:'Esclavina'});put(g.line(fur?8:5,'escl_forro'));flat('escl_broche',c3,.3);const z=Math.max(...g.px.filter(p=>Math.abs(p[0])<26&&p[1]<Y[1]).map(p=>p[2]),0),h=new Shape('Broche de esclavina',{layer:8,mat:'metal'});h.disc([0,362,z*.96+3],13,13,8,'Chest','escl_broche',{bevel:.75});put(h);
  if(t=='medio_manto'){const m=o.side=='derecho'?-1:1,k=new Shape('Medio manto',{layer:7}),R=[];for(let r=0;r<=5;r++){const q=r/5,y=lerp(Y[1]+6,1010,q);R.push(k.ring(Array.from({length:8},(_,i)=>{const an=m*lerp(100,196,i/7)*RAD,p=at(y,an,14+q*26),b=smooth(Y[5],Y[2],y),l=Math.hypot(p[0],p[2]),out=Math.max(l,B.D.cap[0]*(1.02+q*.12)*Math.abs(Math.sin(an))+l*(1-Math.abs(Math.sin(an))));return[p[0]*out/l,y+(i%2?5:-5)*q,p[2]*out/l+(-10*q)]}),p=>{const u=smooth(420,640,p[1]),l=smooth(640,960,p[1]);return{Chest:1-u,Cape:u*(1-l),CapeLow:u*l}}))}k.loft(R,'esclavina',{open:true,flip:m<0});put(k.line(5,'escl_forro'))}}}
