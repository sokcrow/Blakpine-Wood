/* Icosaedro D20: geometría tridimensional proyectada en Canvas 2D, sin WebGL ni azar. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndD20Renderer=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const add=(a,b)=>a.map((n,i)=>n+b[i]),sub=(a,b)=>a.map((n,i)=>n-b[i]),mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.hypot(...a));
 const phi=(1+Math.sqrt(5))/2;
 const vertices=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(unit);
 const edge2=4/(1+phi*phi),near=(a,b)=>Math.abs(dot(sub(a,b),sub(a,b))-edge2)<1e-8,faces=[];
 for(let a=0;a<12;a++)for(let b=a+1;b<12;b++)for(let c=b+1;c<12;c++){
  if(!near(vertices[a],vertices[b])||!near(vertices[b],vertices[c])||!near(vertices[c],vertices[a]))continue;
  let ids=[a,b,c],center=mul(add(add(vertices[a],vertices[b]),vertices[c]),1/3),normal=unit(cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a])));
  if(dot(center,normal)<0){ids=[a,c,b];normal=mul(normal,-1);}
  const down=unit(sub(center,vertices[ids[0]])),right=unit(cross(down,normal));
  faces.push({ids,center,normal,right,number:0});
 }
 let next=1;
 for(const face of faces){if(face.number)continue;face.number=next;faces.find(other=>dot(face.normal,other.normal)<-.999999).number=21-next;next++;}
 for(const v of vertices)Object.freeze(v);for(const f of faces){for(const k of ['ids','center','normal','right'])Object.freeze(f[k]);Object.freeze(f);}Object.freeze(vertices);Object.freeze(faces);
 function orientation(number){const f=faces.find(v=>v.number===number);if(!f)throw Error('DND_D20_FACE_INVALID');return [f.right,cross(f.normal,f.right),f.normal];}
 const planeDistance=dot(faces[0].normal,faces[0].center);
 const apply=(p,m)=>m.map(row=>dot(row,p));
 function spin(p,elapsed){
  const t=elapsed/1000,angles=[t*8+.35,t*11+.5,t*5];let [x,y,z]=p;
  let c=Math.cos(angles[0]),s=Math.sin(angles[0]);[y,z]=[y*c-z*s,y*s+z*c];
  c=Math.cos(angles[1]);s=Math.sin(angles[1]);[x,z]=[x*c+z*s,-x*s+z*c];
  c=Math.cos(angles[2]);s=Math.sin(angles[2]);return [x*c-y*s,x*s+y*c,z];
 }
 function project(p,size){const k=size*.36*4/(4-p[2]);return [size/2+p[0]*k,size/2+p[1]*k];}
 function scene({number=20,elapsed=0,rolling=false,size=160}={}){
  const matrix=orientation(number),rotate=p=>rolling?spin(p,elapsed):apply(p,matrix);
  return faces.map(f=>{const normal=rotate(f.normal),center=rotate(f.center),point=project(center,size),right=project(add(center,mul(rotate(f.right),.1)),size),down=project(add(center,mul(rotate(cross(f.normal,f.right)),.1)),size),k=size*.036;
   return {number:f.number,normal,depth:center[2],points:f.ids.map(id=>project(rotate(vertices[id]),size)),center:point,basis:[(right[0]-point[0])/k,(right[1]-point[1])/k,(down[0]-point[0])/k,(down[1]-point[1])/k]};
  }).filter(f=>4*f.normal[2]-planeDistance>0).sort((a,b)=>a.depth-b.depth);
 }
 function create({document:doc,host,size=160,pixelRatio=1}={}){
  const canvas=doc.createElement('canvas');let ctx;try{ctx=canvas.getContext?.('2d');}catch{}
  if(!ctx)return null;
  const dpr=Math.max(1,Math.min(2,pixelRatio));canvas.width=Math.round(size*dpr);canvas.height=Math.round(size*dpr);canvas.style.width=size+'px';canvas.style.height=size+'px';canvas.setAttribute('aria-hidden','true');canvas.className='dnd-d20-canvas';host.textContent='';host.append(canvas);
  function draw({number=20,elapsed=0,rolling=false,success=null}={}){
   canvas.setAttribute('data-phase',rolling?'rolling':'stopped');canvas.setAttribute('data-face',rolling?'':String(number));
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size,size);
   const edge=success===null?'#fff':success?'#63ff91':'#ff596d';
   for(const face of scene({number,elapsed,rolling,size})){
    const shade=Math.round(5+22*Math.max(0,dot(face.normal,unit([-.5,-.8,1]))));
    ctx.beginPath();face.points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle='rgb('+shade+','+shade+','+shade+')';ctx.fill();
    ctx.strokeStyle=edge;ctx.lineWidth=1.25;ctx.shadowColor=edge;ctx.shadowBlur=success===null?0:2+2*(1+Math.sin(elapsed/180));ctx.stroke();ctx.shadowBlur=0;
    if(face.normal[2]>.12){ctx.save();ctx.clip();ctx.translate(...face.center);ctx.transform(...face.basis,0,0);ctx.fillStyle='#fff';ctx.font='600 '+Math.round(size*.115)+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(face.number),0,0);ctx.restore();}
   }
  }
  draw();return Object.freeze({draw});
 }
 return Object.freeze({vertices,faces,orientation,apply,scene,create});
});
