// knit.js — cable-knit jumper: painted cables, ribbed bands, and the shirt that shows under it at the neck, the cuffs and the hem
import {Shape} from './kit.js';
import {lerp} from './mesh.js';
import * as D from './paint.js';
const{poly,line,mir,fillAll,seam,shadow,tone,INK}=D;
const lit=c=>D.lum(c)<.22?tone(c,1.13):tone(c,1.35),dim=c=>D.lum(c)<.22?tone(c,.5):tone(c,.62);
// one cable: two ropes that cross over and over, drawn as leaning leaves with a lit side
export function cable(x,c,X,y0,y1,w=19,h=46){poly(x,[[X-w-7,y0],[X+w+7,y0],[X+w+7,y1],[X-w-7,y1]],shadow(c));
 for(let y=y0-h,i=0;y<y1;y+=h/2,i++){const m=i%2?1:-1,P=[[X+m*w*.55,y-h*.02],[X+m*w*1.1,y+h*.16],[X+m*w*1.12,y+h*.46],[X+m*w*.62,y+h*.80],[X-m*w*.42,y+h*1.06],[X-m*w*.62,y+h*.86],[X-m*w*.30,y+h*.52],[X+m*w*.10,y+h*.22]];poly(x,P,c);poly(x,[P[1],P[2],P[3],[X+m*w*.1,y+h*.80],[X+m*w*.62,y+h*.5]],lit(c));line(x,P,INK,2.6,true)}
 for(const m of[1,-1])line(x,[[X+m*(w+8),y0],[X+m*(w+8),y1]],dim(c),2.6)}
export function knitBody(x,k,c,B,Y){const T=B.D.torso;
 mir(x,()=>{const X=T[3][1]*.50;if(k!='s'){cable(x,c,X,Y[0]-6,Y[5]+70);line(x,[[X-42,Y[1]+30],[X-46,Y[4]],[X-34,Y[5]+20]],shadow(c),3);poly(x,[[T[3][1]*1.0,Y[2]+26],[T[4][1]*1.02,Y[4]-6],[T[4][1]*.86,Y[5]+16],[T[4][1]*.93,Y[4]-14]],shadow(c));poly(x,[[7,Y[5]+18],[16,Y[4]+16],[22,Y[5]+20]],shadow(c))}})}
export const ribs=(c,n)=>x=>{x.fillStyle=c;x.fillRect(0,0,1,1);for(let i=0;i<n;i++){line(x,[[i/n,0],[i/n,1]],dim(c),.26/n);line(x,[[(i+.34)/n,.08],[(i+.34)/n,.92]],lit(c),.14/n)}line(x,[[0,.03],[1,.03]],INK,.05)};
// ribbed hem that gathers the cloth above it
export function hemBand(X,c,e){const{L,Y,strip,put}=X,w=L.hang(.7),g=new Shape('Elástico',{layer:3,mat:'tela'});strip('elastico',ribs(c,46),8,1);
 g.loft([[8,e+7],[15,e+5],[54,e+2]].map(([d,ee])=>g.ring(L.sect(Y[5]+d,ee),w)),null,{strip:'elastico'});put(g.hem(5))}
// ribbed neckline, painted along the edge of the opening
export function neckRib(x,c,W,front){const y=front?338:326,I=[[0,y],[14,y],[W+10,322],[W+16,300]],O=[[0,y+19],[20,y+18],[W+27,330],[W+36,300]];mir(x,()=>{poly(x,[...I,...[...O].reverse()],c);for(let s=0;s<3;s++)for(let q=0;q<5;q++){const u=(q+.5)/5,a=[0,1].map(k=>lerp(I[s][k],I[s+1][k],u)),b=[0,1].map(k=>lerp(O[s][k],O[s+1][k],u));line(x,[a,b],dim(c),2.6)}line(x,O,INK,3);line(x,I,INK,2.6)})}
// shirt tails: rounded at the sides, split at the front
export function shirtTail(X,c,e){const{L,Y,paint,put}=X,w=L.hang(.75),g=new Shape('Faldón de la camisa',{layer:2,mat:'tela'}),y0=Y[5]+34,N=16;
 paint('faldon_camisa',(x,k)=>{fillAll(x,c);if(k=='f')mir(x,()=>{line(x,[[11,Y[5]],[13,Y[6]+80]],shadow(c),3.4)});line(x,[[-300,y0+22],[300,y0+22]],shadow(c),6)},.8);
 const row=(d,ee,t)=>Array.from({length:N+1},(_,i)=>{const a=.055+i/N*(2*Math.PI-.11),f=Math.cos(a),y=y0+d+t*(f>0?10*f:26*-f)-t*24*Math.abs(Math.sin(a))**3,q=L.at(L.sect(Math.min(y,Y[6]),ee),a),s=t&&(i==0||i==N)?(i?-1:1)*7:0;return[q[0]+s,y,q[2]]});
 g.loft([row(0,e-3,0),row(26,e+2,0),row(62,e+9,1)].map(r=>g.ring(r,w)),'faldon_camisa',{open:true});put(g.hem(4))}
