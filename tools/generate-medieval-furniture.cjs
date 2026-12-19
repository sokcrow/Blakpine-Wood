/* Generador sin dependencias: Node.js / geometría en metros, dimensiones fuente en pies. */
const buildMedievalPack=function buildMedievalPack(){
 const defs=[
 ["barril_madera_medieval","Barril de madera","Almacenamiento","BA",2.5,2.5,3.1,"Barril de duelas y aros de hierro.",["taberna","bodega"]],
 ["tonel_bodega_medieval","Tonel de bodega","Almacenamiento","TO",5.1,3.4,3.7,"Tonel horizontal en soportes de madera.",["bodega","taberna"]],
 ["banco_largo_medieval","Banco largo de taberna","Asientos","BL",6,1.6,1.75,"Banco de tablones y caballetes.",["taberna","comedor"]],
 ["arcon_reforzado_medieval","Arcón reforzado","Almacenamiento","AR",3.6,2.2,2.4,"Arcón de madera con cerradura y herrajes.",["cofre","bodega"]],
 ["cama_paja_medieval","Cama de paja","Descanso","CP",3.4,6.4,1.8,"Armazón de madera, paja, manta y almohada.",["aldea","descanso"]],
 ["estanteria_madera_medieval","Estantería de madera","Almacenamiento","EM",4.5,1.65,6.1,"Estantería abierta de cuatro niveles.",["almacen","bodega"]],
 ["mesa_taberna_medieval","Mesa de taberna","Superficies","MT",6.2,3,2.8,"Mesa comunal de tablones con caballetes.",["taberna","comedor"]],
 ["armario_rustico_medieval","Armario rústico","Almacenamiento","AM",4.2,2.3,6.3,"Armario de puertas reforzadas y bisagras de hierro.",["aldea","almacen"]],
 ["baul_viaje_medieval","Baúl de viaje","Almacenamiento","BV",2.6,1.7,1.9,"Baúl pequeño de tapa abombada, flejes de hierro y argolla para candado.",["cofre","aldea"]],
 ["comoda_cajones_medieval","Cómoda de cajones","Almacenamiento","CC",3.4,1.9,3.2,"Cómoda de tres cajones; el superior tiene cerradura.",["aldea","dormitorio"]],
 ["candado_hierro_medieval","Candado de hierro","Accesorios","CH",.45,.25,.6,"Candado de hierro con grillete. Se coloca en una argolla.",["cerradura","aldea"]],
 ["placa_presion_medieval","Placa de presión","Mecanismos","PP",4.6,4.6,.4,"Losa de piedra que se hunde al pisarla. Activa puertas, trampas o señales.",["mecanismo","trampa","mazmorra"]],
 ["boton_pared_medieval","Botón de pared","Mecanismos","BP",1.6,.7,3.4,"Piedra suelta en el muro que esconde un botón.",["mecanismo","trampa","mazmorra"]]
 ].map(([id,name,category,shortCode,widthFt,depthFt,heightFt,description,extra])=>({id,name,category,shortCode,widthFt,depthFt,heightFt,description,tags:["medieval","fantasia",...extra],environment:"interior",blocksMovement:true,pack:"medieval_01",glb:"modelos_glb/"+id+".glb",thumbnail:"miniaturas/"+id+".png",...(id==="mesa_taberna_medieval"?{supportSurfaces:[{id:"top",xFt:0,zFt:0,widthFt:5.9,depthFt:2.75,heightFt:2.8}]}:{})}));
 const pal=[[104,68,45],[69,48,34],[141,99,59],[165,123,75],[61,62,60],[187,150,68],[158,150,124],[111,94,72],[119,74,49],[106,77,43],[126,121,104],[57,40,29],[155,125,81],[108,57,49],[83,91,74],[40,44,46]];
 const enc=s=>{const out=[];for(const c of s){let n=c.codePointAt(0);if(n<128)out.push(n);else if(n<2048)out.push(192|(n>>6),128|(n&63));else if(n<65536)out.push(224|(n>>12),128|((n>>6)&63),128|(n&63));else out.push(240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63));}return Uint8Array.from(out);};
 const cat=parts=>{let n=0;for(const p of parts)n+=p.length;const b=new Uint8Array(n);let j=0;for(const p of parts){b.set(p,j);j+=p.length;}return b;};
 const be=n=>Uint8Array.of(n>>>24&255,n>>>16&255,n>>>8&255,n&255);
 const le=n=>Uint8Array.of(n&255,n>>>8&255,n>>>16&255,n>>>24&255);
 const crc=b=>{let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
 const ck=(n,d)=>{const c=enc(n);return cat([be(d.length),c,d,be(crc(cat([c,d])))]);};
 const png=(w,h,p)=>{
  const b=new Uint8Array(h*(w*4+1));for(let y=0;y<h;y++)b.set(p.subarray(y*w*4,(y+1)*w*4),y*(w*4+1)+1);
  const blocks=[Uint8Array.of(120,1)];for(let at=0;at<b.length;){const n=Math.min(65535,b.length-at);blocks.push(Uint8Array.of(at+n===b.length?1:0,n&255,n>>8&255,~n&255,~n>>8&255),b.subarray(at,at+n));at+=n;}
  let a=1,z=0;for(const v of b){a=(a+v)%65521;z=(z+a)%65521;}blocks.push(be(((z<<16)|a)>>>0));
  return cat([Uint8Array.of(137,80,78,71,13,10,26,10),ck("IHDR",cat([be(w),be(h),Uint8Array.of(8,6,0,0,0)])),ck("IDAT",cat(blocks)),ck("IEND",new Uint8Array())]);
 };
 const tex=new Uint8Array(64*64*4);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const t=(x>>4)+4*(y>>4),xx=x%16,yy=y%16,n=((x*17+y*31+(x*y%17)*13+t*7)%17)-8;let grain=0;
   if([0,1,2,3,8,9,11].includes(t))grain=(xx%5===0?-18:0)+(yy%7===0?-7:0)+(xx%5===1?5:0);
   else if(t===5)grain=((xx+yy)%3===0?21:-7)+(xx%4===0?8:0);
   else if(t===4||t===15)grain=yy%6===0?10:-2;
   else if(t===6||t===13||t===14)grain=(xx+yy)%4===0?9:-2;
   else if(t===12)grain=xx%3===0?15:-5;
   else grain=(xx+yy*2)%5===0?10:-4;
   const j=(y*64+x)*4;for(let k=0;k<3;k++)tex[j+k]=Math.max(0,Math.min(255,pal[t][k]+n+grain));tex[j+3]=255;
 }
 const texture=png(64,64,tex);
 function mesh(){
  const P=[],N=[],U=[],I=[],ft=.3048;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const len=Math.hypot(...a)||1;return a.map(x=>x/len);};
  function vertex(p,n,t,j){P.push(p[0]*ft,p[1]*ft,p[2]*ft);N.push(...n);const col=t%4,row=t>>2,uu=[.65,15.35,15.35,.65],vv=[15.35,15.35,.65,.65];U.push((col*16+uu[j])/64,(row*16+vv[j])/64);}
  function quad(a,b,c,d,t){const n=unit(cross(sub(b,a),sub(d,a))),v=P.length/3;vertex(a,n,t,0);vertex(b,n,t,1);vertex(c,n,t,2);vertex(d,n,t,3);I.push(v,v+1,v+2,v,v+2,v+3);}
  function tri(a,b,c,t){const n=unit(cross(sub(b,a),sub(c,a))),v=P.length/3;vertex(a,n,t,0);vertex(b,n,t,1);vertex(c,n,t,2);I.push(v,v+1,v+2);}
  function box(x,y,z,w,h,d,t=0,top=t){const l=x-w/2,r=x+w/2,b=y,T=y+h,f=z+d/2,k=z-d/2;quad([l,b,f],[r,b,f],[r,T,f],[l,T,f],t);quad([r,b,k],[l,b,k],[l,T,k],[r,T,k],t);quad([r,b,f],[r,b,k],[r,T,k],[r,T,f],t);quad([l,b,k],[l,b,f],[l,T,f],[l,T,k],t);quad([l,T,f],[r,T,f],[r,T,k],[l,T,k],top);quad([l,b,k],[r,b,k],[r,b,f],[l,b,f],t);}
  function beam(a,b,w,t){const axis=unit(sub(b,a));let side=unit(cross(axis,[0,0,1]));if(Math.hypot(...side)<.01)side=[1,0,0];const up=unit(cross(axis,side));const v=(p,s,u)=>p.map((x,i)=>x+s*side[i]*w/2+u*up[i]*w/2);
    const A=v(a,1,1),B=v(a,-1,1),C=v(a,-1,-1),D=v(a,1,-1),E=v(b,1,1),F=v(b,-1,1),G=v(b,-1,-1),H=v(b,1,-1);
    quad(A,E,F,B,t);quad(D,C,G,H,t);quad(A,D,H,E,t);quad(B,F,G,C,t);quad(E,H,G,F,t);quad(A,B,C,D,t);
  }
  const cp=(x,y,z,axis,p,r,a)=>axis==="y"?[x+r*Math.cos(a),p,z+r*Math.sin(a)]:[p,y+r*Math.cos(a),z+r*Math.sin(a)];
  function cask(x,y,z,axis,len,r){
    const n=16,st=[0,.13,.42,.58,.87,1],rs=[.83,.93,1.04,1.04,.93,.83],low=(axis==="y"?y:x)-len/2;
    for(let j=0;j<5;j++)for(let i=0;i<n;i++){
     const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n,p=cp(x,y,z,axis,low+st[j]*len,r*rs[j],a),q=cp(x,y,z,axis,low+st[j]*len,r*rs[j],b),s=cp(x,y,z,axis,low+st[j+1]*len,r*rs[j+1],b),t=cp(x,y,z,axis,low+st[j+1]*len,r*rs[j+1],a);
     axis==="y"?quad(q,p,t,s,i%3?0:8):quad(p,q,s,t,i%3?2:8);
    }
    for(const flip of [false,true]){
     const v=low+(flip?len:0),center=axis==="y"?[x,v,z]:[v,y,z];
     for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n,p=cp(x,y,z,axis,v,r*.84,a),q=cp(x,y,z,axis,v,r*.84,b);flip?tri(center,q,p,3):tri(center,p,q,3);}
    }
    for(const [f,rr] of [[.12,.92],[.48,1.043],[.88,.92]])for(let i=0;i<n;i++){
     const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n,v=low+f*len,R=r*(rr+.019);
     const p=cp(x,y,z,axis,v-len*.026,R,a),q=cp(x,y,z,axis,v-len*.026,R,b),s=cp(x,y,z,axis,v+len*.026,R,b),t=cp(x,y,z,axis,v+len*.026,R,a);
     axis==="y"?quad(q,p,t,s,4):quad(p,q,s,t,4);
    }
  }
  function jar(x,y,z,r,h){for(let i=0;i<10;i++){const a=i*Math.PI/5,b=(i+1)*Math.PI/5;quad([x+r*Math.cos(a),y,z+r*Math.sin(a)],[x+r*Math.cos(b),y,z+r*Math.sin(b)],[x+r*.68*Math.cos(b),y+h,z+r*.68*Math.sin(b)],[x+r*.68*Math.cos(a),y+h,z+r*.68*Math.sin(a)],7);}}
  const self={P,N,U,I,box,beam,quad,tri,cask,jar,parts:[],anchors:[]};
  // Punto vacío (sin malla) para colgar objetos, p. ej. el candado en la argolla.
  self.anchor=(name,pos)=>self.anchors.push({name,pos});
  // Pieza móvil: geometría en coordenadas del mueble; el nodo se coloca en su pivote (bisagra).
  self.part=(name,pivot,build)=>{const child=mesh();build(child);self.parts.push({name,pivot,mesh:child});};
  return self;
 }
 function sculpt(m,d){
 const {id,heightFt:h}=d,B=m.box,T=m.beam;
 if(id==="barril_madera_medieval"){m.cask(0,h/2,0,"y",h-.08,1.12);B(0,h-.03,0,.13,.03,.12,4);for(const x of [-.55,.55])B(x,.02,0,.15,.08,.5,1);}
 if(id==="tonel_bodega_medieval"){for(const x of [-1.52,1.52]){B(x,.06,0,.52,.25,3.05,1);for(const z of [-1.04,1.04])T([x-.19,.17,z],[x+.15,1.10,z*.7],.23,1);B(x,.52,0,.4,.25,2.1,2);}m.cask(0,1.9,0,"x",4.9,1.52);B(0,h-.09,0,.23,.14,.18,4);}
 if(id==="banco_largo_medieval"){for(const z of [-.39,.39])B(0,1.46,z,5.94,.21,.72,0,2);for(const x of [-2.23,2.23]){B(x,.13,0,.34,1.31,1.2,1);B(x,.08,0,1.12,.15,1.45,8);for(const z of [-.48,.48])T([x,.25,z],[x+(x<0?.36:-.36),1.29,z],.17,0);}B(0,.54,0,5,.19,.22,2);for(const x of [-2.65,2.65])for(const z of [-.39,.39])B(x,1.68,z,.06,.025,.07,4);}
 if(id==="arcon_reforzado_medieval"){B(0,.16,0,3.46,.14,2.1,8);B(0,.16,.99,3.46,1.52,.12,8);B(0,.16,-.99,3.46,1.52,.12,8);for(const x of [-1.67,1.67])B(x,.16,0,.12,1.52,2.1,8);B(0,.3,0,3.2,.03,1.84,11);for(const x of [-1.54,1.54]){B(x,.15,1.119,.19,1.53,.13,4);B(x,.15,-1.119,.19,1.53,.13,4);}for(const y of [.48,1.43])B(0,y,1.1,3.35,.115,.095,1);B(0,1.16,1.17,.33,.45,.11,4);B(0,1.12,1.245,.09,.13,.03,10);for(const x of [-1.46,1.46])for(const z of [-.75,.75])B(x,0,z,.28,.20,.25,11);
  m.part("TAPA_PIVOTE",[0,1.68,-1.1],L=>{L.anchor("ARGOLLA",[0,1.0,1.27]);for(let i=-1;i<=1;i++)L.box(i*.87,1.68,0,.79,.32,2.15,i===0?2:0);L.box(0,1.93,0,3.52,.18,2.2,1);for(const x of [-1.54,1.54]){L.box(x,1.68,1.119,.19,.65,.13,4);L.box(x,1.68,-1.119,.19,.65,.13,4);L.box(x,1.85,0,.2,.19,2.25,4);}L.box(0,1.5,1.19,.16,.36,.07,4);});}
 if(id==="cama_paja_medieval"){for(const z of [-2.65,2.65])B(0,.3,z,3.26,.28,.25,1);for(const x of [-1.5,1.5])B(x,.3,0,.25,.3,6.1,1);for(const x of [-1.51,1.51])for(const z of [-2.85,2.85])B(x,.04,z,.29,.97,.32,8);for(const z of [-2.7,2.7])B(0,.92,z,3.25,.19,.20,2);B(0,.56,0,3.02,.27,5.7,5);for(let i=0;i<16;i++)B((i%3-1)*.15,.82+(i%3)*.023,-2.45+i*.31,2.76,.048,.12,i%4===0?12:5);B(0,.91,1.47,2.85,.12,2.15,13);B(0,.97,-2.12,2.1,.24,.67,6);for(const x of [-1.39,1.39])B(x,.74,0,.055,.1,4.25,12);}
 if(id==="estanteria_madera_medieval"){for(const x of [-2.08,2.08])for(const z of [-.66,.66])B(x,.02,z,.28,5.95,.28,1);for(const y of [.48,2.18,3.90,5.73]){B(0,y,0,4.45,.22,1.63,2);for(const x of [-1.76,0,1.76])T([x,y-.55,-.65],[x,y-.1,-.65],.13,8);}B(0,5.91,0,4.5,.2,1.68,1);for(const y of [1.15,2.94,4.63])B(0,y,-.78,3.91,.1,.12,8);m.jar(-1.16,.7,.11,.25,.48);m.jar(-.45,.7,.1,.18,.39);B(1.15,.7,0,.83,.5,.76,9);B(-1.27,2.4,.13,.55,.9,.85,11);for(let i=0;i<5;i++)B(-.1+i*.23,4.14,.1,.19,.78,.75,i%2?13:6);}
 if(id==="mesa_taberna_medieval"){for(let i=0;i<4;i++)B(0,2.49,-1.12+i*.745,6.1,.26,.7,i%2?0:2,2);for(const x of [-2.15,2.15]){B(x,.16,0,.62,2.28,1.18,1);B(x,.10,0,1,.21,2.32,8);for(const z of [-.93,.93])T([x,.28,z],[x,1.9,z*.26],.2,8);}B(0,.97,0,5.1,.28,.35,0);for(const x of [-2,0,2])B(x,2.73,0,.09,.025,.09,4);}
 if(id==="armario_rustico_medieval"){m.anchor("ARGOLLA",[0,2.62,1.42]);B(0,.16,-1.04,4.14,5.87,.18,1);for(const x of [-1.98,1.98])B(x,.16,0,.18,5.87,2.26,1);B(0,.16,0,4.14,.2,2.26,1);B(0,5.83,0,4.14,.2,2.26,1);B(0,.37,-.05,3.74,.02,1.9,11);for(const y of [2.1,3.9])B(0,y,-.05,3.78,.1,1.9,2);B(0,.37,-.92,3.74,5.4,.03,11);B(0,6.02,0,4.2,.24,2.3,2);for(const x of [-1.87,0,1.87])B(x,.28,1.16,.2,5.64,.18,8);for(const y of [.36,5.66])B(0,y,1.17,4.1,.22,.17,2);
  for(const x of [-.92,.92])m.part(x<0?"HOJA_IZQ":"HOJA_DER",[x<0?-1.785:1.785,0,1.165],L=>{L.box(x,.54,1.165,1.73,4.97,.11,0);for(const y of [.95,2.85,4.87])L.box(x,y,1.245,1.65,.18,.08,8);L.beam([x-.69,.96,1.27],[x+.69,4.75,1.27],.16,1);L.box(x<0?-.11:.11,3.05,1.31,.18,.33,.09,4);L.box(x<0?-.11:.11,3.19,1.39,.18,.06,.14,10);for(const y of [1.19,4.83])L.box(x<0?-1.78:1.78,y,1.32,.09,.46,.13,4);});
  for(const x of [-1.78,1.78])B(x,0,0,.34,.25,1.9,11);}
 if(id==="baul_viaje_medieval"){B(0,.12,0,2.5,.1,1.5,8);for(const z of [-.7,.7])B(0,.12,z,2.5,1.1,.1,8);for(const x of [-1.2,1.2])B(x,.12,0,.1,1.1,1.5,8);B(0,.23,0,2.3,.02,1.3,11);for(const x of [-1.1,1.1])for(const z of [-.6,.6])B(x,0,z,.2,.12,.2,11);for(const x of [-.8,.8]){B(x,.12,.76,.12,1.1,.05,4);B(x,.12,-.76,.12,1.1,.05,4);}B(0,.95,.78,.24,.22,.05,4);
  m.part("TAPA_PIVOTE",[0,1.22,-.75],L=>{L.anchor("ARGOLLA",[0,.5,.88]);L.box(0,1.22,0,2.6,.22,1.6,0);L.box(0,1.44,0,2.4,.14,1.4,2);L.box(0,1.58,0,2.1,.1,1.1,2);for(const x of [-.8,.8])L.box(x,1.22,0,.12,.46,1.64,4);L.box(0,1.02,.82,.14,.32,.05,4);});}
 if(id==="comoda_cajones_medieval"){B(0,0,0,3.4,.2,1.8,11);for(const x of [-1.62,1.62])B(x,.2,0,.16,2.8,1.8,1);B(0,3.0,0,3.5,.2,1.9,2);B(0,.2,-.84,3.2,2.8,.1,1);for(const y of [1.12,1.93])B(0,y,0,3.1,.06,1.7,1);
  for(const y of [.32,1.18]){B(0,y,.86,3.06,.75,.08,0);B(0,y+.33,.93,.4,.08,.06,4);}
  m.part("CAJON",[0,2.0,0],L=>{L.box(0,2.0,.86,3.06,.92,.08,0);L.box(0,2.02,0,2.9,.06,1.6,1);for(const x of [-1.42,1.42])L.box(x,2.02,0,.06,.6,1.6,1);L.box(0,2.02,-.78,2.9,.6,.06,1);L.box(0,2.09,0,2.8,.01,1.5,11);L.box(0,2.5,.93,.4,.08,.06,4);L.box(0,2.24,.91,.07,.12,.03,10);});}
 if(id==="placa_presion_medieval"){for(const [x,z,w,d] of [[0,-2.2,4.6,.2],[0,2.2,4.6,.2],[-2.2,0,.2,4.2],[2.2,0,.2,4.2]])B(x,0,z,w,.32,d,10);B(0,0,0,4.2,.08,4.2,15);
  m.part("PLACA",[0,.3,0],L=>{L.box(0,.08,0,4.1,.24,4.1,6);for(const x of [-1.37,0,1.37])L.box(x,.31,0,.06,.02,4.0,10);for(const z of [-1.37,0,1.37])L.box(0,.31,z,4.0,.02,.06,10);});}
 if(id==="boton_pared_medieval"){B(0,0,-.1,1.6,3.4,.5,10);for(const y of [.85,1.7,2.55])B(0,y,.16,1.62,.05,.04,15);B(0,2.0,.16,.8,.8,.04,15);
  m.part("BOTON",[0,2.4,.2],L=>{L.box(0,2.02,.2,.7,.7,.26,6);L.box(0,2.2,.34,.3,.3,.06,14);});}
 if(id==="candado_hierro_medieval"){B(0,0,0,.36,.3,.16,4);for(const x of [-.11,.11])T([x,.28,0],[x,.5,0],.05,4);T([-.12,.5,0],[.12,.5,0],.05,4);B(0,.09,.081,.04,.08,.01,10);}
 }
 function glb(m,id){
  const ft=.3048,bytes=[],views=[],accessors=[],meshes=[],nodes=[{name:id,mesh:0}];let len=0;
  const add=(a,target)=>{const pad=(4-len%4)%4;if(pad){bytes.push(new Uint8Array(pad));len+=pad;}const i=views.length;views.push({buffer:0,byteOffset:len,byteLength:a.byteLength,...(target?{target}:{})});bytes.push(new Uint8Array(a.buffer,a.byteOffset,a.byteLength));len+=a.byteLength;return i;};
  const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
  const pieces=[{name:id,mesh:m,pivot:[0,0,0]},...m.parts];
  pieces.forEach((piece,k)=>{
   const off=piece.pivot.map(v=>v*ft),P=piece.mesh.P.map((v,i)=>v-off[i%3]);
   const p=new Float32Array(P),n=new Float32Array(piece.mesh.N),u=new Float32Array(piece.mesh.U),ix=new Uint16Array(piece.mesh.I);
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<p.length;i+=3)for(let c=0;c<3;c++){lo[c]=Math.min(lo[c],p[i+c]);hi[c]=Math.max(hi[c],p[i+c]);mn[c]=Math.min(mn[c],p[i+c]+off[c]);mx[c]=Math.max(mx[c],p[i+c]+off[c]);}
   const a=accessors.length;
   accessors.push({bufferView:add(new Uint8Array(ix.buffer),34963),componentType:5123,count:ix.length,type:"SCALAR"},
    {bufferView:add(new Uint8Array(p.buffer),34962),componentType:5126,count:p.length/3,type:"VEC3",min:lo,max:hi},
    {bufferView:add(new Uint8Array(n.buffer),34962),componentType:5126,count:n.length/3,type:"VEC3"},
    {bufferView:add(new Uint8Array(u.buffer),34962),componentType:5126,count:u.length/2,type:"VEC2"});
   meshes.push({name:piece.name,primitives:[{attributes:{POSITION:a+1,NORMAL:a+2,TEXCOORD_0:a+3},indices:a,material:0,mode:4}]});
   const at=k?(nodes[0].children||=[]).push(nodes.length)&&nodes.push({name:piece.name,mesh:k,translation:off})-1:0;
   for(const a of piece.mesh.anchors){const i=nodes.push({name:a.name,translation:a.pos.map((v,c)=>v*ft-off[c])})-1;(nodes[at].children||=[]).push(i);}
  });
  const vt=add(texture);
  const pad=(4-len%4)%4;if(pad){bytes.push(new Uint8Array(pad));len+=pad;}
  const bin=cat(bytes);
  const doc={asset:{version:"2.0",generator:"Blakpine Wood medieval furniture pack v1"},scene:0,scenes:[{nodes:[0]}],nodes,meshes,materials:[{name:"pixel_medieval",doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1}}],samplers:[{magFilter:9728,minFilter:9728,wrapS:33071,wrapT:33071}],textures:[{sampler:0,source:0}],images:[{mimeType:"image/png",bufferView:vt}],buffers:[{byteLength:bin.length}],bufferViews:views,accessors};
  const j=enc(JSON.stringify(doc)),jp=cat([j,new Uint8Array((4-j.length%4)%4).fill(32)]);
  const verts=pieces.reduce((t,x)=>t+x.mesh.P.length/3,0),tris=pieces.reduce((t,x)=>t+x.mesh.I.length/3,0);
  return {data:cat([le(0x46546c67),le(2),le(28+jp.length+bin.length),le(jp.length),le(0x4e4f534a),jp,le(bin.length),le(0x004e4942),bin]),stats:{verts,tris,min:mn,max:mx,parts:m.parts.map(x=>x.name)}};
 }
 function flatten(m){const out={P:[...m.P],N:[...m.N],U:[...m.U],I:[...m.I]};for(const part of m.parts){const base=out.P.length/3;out.P.push(...part.mesh.P);out.N.push(...part.mesh.N);out.U.push(...part.mesh.U);out.I.push(...part.mesh.I.map(i=>i+base));}return out;}
 function thumbnail(m){
  m=flatten(m);
  const w=112,h=112,px=new Uint8Array(w*h*4),depth=new Float32Array(w*h).fill(-Infinity),p=m.P,u=m.U,n=m.N,indices=m.I,proj=[],box=[Infinity,Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2],a=(x-z)*.7071,b=(x+z)*.37-y*.85;proj.push([a,b,x*.5+y*.7+z*.5]);box[0]=Math.min(box[0],a);box[1]=Math.min(box[1],b);box[2]=Math.max(box[2],a);box[3]=Math.max(box[3],b);}
  const scale=Math.min(91/(box[2]-box[0]),89/(box[3]-box[1])),ox=w/2-(box[0]+box[2])*scale/2,oy=h/2-(box[1]+box[3])*scale/2;
  for(let j=0;j<indices.length;j+=3){const ids=indices.slice(j,j+3),A=proj[ids[0]],B=proj[ids[1]],C=proj[ids[2]],x0=A[0]*scale+ox,y0=A[1]*scale+oy,x1=B[0]*scale+ox,y1=B[1]*scale+oy,x2=C[0]*scale+ox,y2=C[1]*scale+oy,area=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0);if(Math.abs(area)<.00001)continue;
   const light=.71+.27*Math.max(0,n[ids[0]*3]*.55+n[ids[0]*3+1]*.75+n[ids[0]*3+2]*.4);
   for(let y=Math.max(0,Math.floor(Math.min(y0,y1,y2)));y<=Math.min(h-1,Math.ceil(Math.max(y0,y1,y2)));y++)for(let x=Math.max(0,Math.floor(Math.min(x0,x1,x2)));x<=Math.min(w-1,Math.ceil(Math.max(x0,x1,x2)));x++){
    const a=((x+.5-x0)*(y2-y0)-(y+.5-y0)*(x2-x0))/area,b=((x1-x0)*(y+.5-y0)-(y1-y0)*(x+.5-x0))/area;if(a<0||b<0||a+b>1)continue;
    const c=1-a-b,z=A[2]*c+B[2]*a+C[2]*b,k=y*w+x;if(z<=depth[k])continue;depth[k]=z;
    const tu=u[ids[0]*2]*c+u[ids[1]*2]*a+u[ids[2]*2]*b,tv=u[ids[0]*2+1]*c+u[ids[1]*2+1]*a+u[ids[2]*2+1]*b,src=(Math.max(0,Math.min(63,Math.floor(tv*64)))*64+Math.max(0,Math.min(63,Math.floor(tu*64))))*4;for(let i=0;i<3;i++)px[k*4+i]=Math.round(tex[src+i]*light);px[k*4+3]=255;
   }
  }
  return png(w,h,px);
 }
 const files=[],stats=[];
 for(const d of defs){const m=mesh();sculpt(m,d);const g=glb(m,d.id),th=thumbnail(m);files.push({path:"forest-horror/biblioteca/"+d.glb,bytes:g.data});files.push({path:"forest-horror/biblioteca/"+d.thumbnail,bytes:th});stats.push({id:d.id,glbBytes:g.data.length,thumbBytes:th.length,...g.stats});}
 return {defs,files,stats};
};
if(typeof require==='function' && typeof module==='object' && require.main===module){
 const fs=require('node:fs'),path=require('node:path');
 for(const file of buildMedievalPack().files){fs.mkdirSync(path.dirname(file.path),{recursive:true});fs.writeFileSync(file.path,file.bytes);console.log(file.path);}
}
