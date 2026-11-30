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
 function project(p,size){const k=size*.36*4/(4-p[2]);return [size/2+p[0]*k,size/2+p[1]*k];}
 function scene({number=20,size=160}={}){
  const matrix=orientation(number),rotate=p=>apply(p,matrix);
  return faces.map(f=>{const normal=rotate(f.normal),center=rotate(f.center),point=project(center,size),right=project(add(center,mul(rotate(f.right),.1)),size),down=project(add(center,mul(rotate(cross(f.normal,f.right)),.1)),size),k=size*.036;
   return {number:f.number,normal,depth:center[2],points:f.ids.map(id=>project(rotate(vertices[id]),size)),center:point,basis:[(right[0]-point[0])/k,(right[1]-point[1])/k,(down[0]-point[0])/k,(down[1]-point[1])/k]};
  }).filter(f=>4*f.normal[2]-planeDistance>0).sort((a,b)=>a.depth-b.depth);
 }
 function rotateQuaternion(p,q){const u=q.slice(0,3),t=mul(cross(u,p),2);return add(add(p,mul(t,q[3])),cross(u,t));}
 function physicalScene(state,size=360){
  // Render scale is independent of the small body's physical dimensions; never alter its rotation.
  if(state.radius!==.8){const scale=.8/state.radius;state={...state,radius:.8,bodies:state.bodies.map(b=>({...b,position:b.position.map(n=>n*scale)}))};}
  if(state.bodies.length>1){
   const width=size/state.bodies.length,move=(p,x)=>[p[0]+x,p[1]];
   const views=state.bodies.map((body,index)=>{
    const view=physicalScene({...state,viewFraction:1/state.bodies.length,bodies:[body],dice:state.dice?[state.dice[index]]:null},size),x=index*width-(size-width)/2;
    return {clip:[index*width,0,width,size*.75],shadows:view.shadows.map(shadow=>({...shadow,center:move(shadow.center,x)})),floor:view.floor.map(p=>move(p,x)),grid:view.grid.map(line=>line.map(p=>move(p,x))),faces:view.faces.map(f=>({...f,points:f.points.map(p=>move(p,x)),center:move(f.center,x)}))};
   });
   return {views,faces:views.flatMap(v=>v.faces),floor:[],grid:[]};
  }
  const height=size*.75,sin=Math.sin(Math.PI*55/180),cos=Math.cos(Math.PI*55/180),focal=size*.94;
  const body=state.bodies[0],p=body.position,fraction=state.viewFraction||1,travel=1.2*fraction;
  // A fixed travel zone reveals the throw. Pan only beyond it, keeping the die large enough to read.
  const centerX=p[0]-Math.max(-travel,Math.min(travel,p[0])),centerZ=p[2]-Math.max(-.5,Math.min(.5,p[2]));
  const centerY=Math.max(0,p[1]-1.8),x=p[0]-centerX,y=p[1]-centerY,z=p[2]-centerZ,depth=sin*y+cos*z+state.radius;
  const distance=Math.max(6,depth+(Math.abs(x)+state.radius)*focal/(size*fraction/2-10),depth+(Math.abs(-cos*y+sin*z)+state.radius)*focal/(height*.4-10));
  const view=p=>{const x=p[0]-centerX,y=p[1]-centerY,z=p[2]-centerZ;return [x,-cos*y+sin*z,sin*y+cos*z];};
  const normalView=n=>[n[0],-cos*n[1]+sin*n[2],sin*n[1]+cos*n[2]];
  const screen=p=>{const v=view(p),k=focal/(distance-v[2]);return [size/2+v[0]*k,height*.6+v[1]*k];};
  const list=[];
  state.bodies.forEach((body,index)=>{
   const world=p=>add(rotateQuaternion(mul(p,state.radius),body.quaternion),body.position);
   for(const f of faces){
    const n=normalView(rotateQuaternion(f.normal,body.quaternion)),center=world(f.center),cv=view(center);
    if(dot(n,[-cv[0],-cv[1],distance-cv[2]])<=0)continue;
    const point=screen(center),right=screen(world(add(f.center,mul(f.right,.1)))),down=screen(world(add(f.center,mul(cross(f.normal,f.right),.1)))),k=size*.012;
    const basis=[(right[0]-point[0])/k,(right[1]-point[1])/k,(down[0]-point[0])/k,(down[1]-point[1])/k];
    if(basis[0]*basis[3]-basis[1]*basis[2]<0){basis[2]*=-1;basis[3]*=-1;}
    list.push({number:f.number,normal:n,depth:cv[2],points:f.ids.map(id=>screen(world(vertices[id]))),center:point,basis,upper:state.dice?.[index]===f.number});
   }
  });
  const extent=distance*.8,left=centerX-extent,right=centerX+extent,back=centerZ-extent,front=centerZ+extent,grid=Array.from({length:2*Math.ceil(extent)+1},(_,i)=>i-Math.ceil(extent));
  const ground=view([p[0],0,p[2]]),shadow={center:screen([p[0],0,p[2]]),radius:Math.max(3,focal*state.radius*.55/(distance-ground[2])),opacity:.5/(1+p[1])};
  return {faces:list.sort((a,b)=>a.depth-b.depth),shadows:[shadow],floor:[[left,0,back],[right,0,back],[right,0,front],[left,0,front]].map(screen),grid:grid.flatMap(n=>[[[Math.floor(centerX)+n,0,back],[Math.floor(centerX)+n,0,front]].map(screen),[[left,0,Math.floor(centerZ)+n],[right,0,Math.floor(centerZ)+n]].map(screen)])};
 }
 function create({document:doc,host,size=160,pixelRatio=1}={}){
  const canvas=doc.createElement('canvas');let ctx;try{ctx=canvas.getContext?.('2d');}catch{}
  if(!ctx)return null;
  const dpr=Math.max(1,Math.min(2,pixelRatio)),height=size*.75;canvas.width=Math.round(size*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=size+'px';canvas.style.height=height+'px';canvas.setAttribute('aria-hidden','true');canvas.className='dnd-d20-canvas';host.textContent='';host.append(canvas);
  function draw({number=20,elapsed=0,success=null,state=null}={}){
   canvas.setAttribute('data-phase',state?state.phase:'ready');canvas.setAttribute('data-face',state?(state.dice||[]).join(','):String(number));
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size,height);
   const edge=success===null?'#fff':success?'#63ff91':'#ff596d';
   let views;
   if(state){const physical=physicalScene(state,size);views=physical.views||[physical];}
   else{const previewSize=Math.min(160,size),offset=[(size-previewSize)/2,(height-previewSize)/2];views=[{faces:scene({number,size:previewSize}).map(f=>({...f,points:f.points.map(p=>add(p,offset)),center:add(f.center,offset)}))}];}
   for(const view of views){
    ctx.save();
    if(view.clip){ctx.beginPath();ctx.rect(...view.clip);ctx.clip();}
    if(view.floor){ctx.beginPath();view.floor.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle='#0c0c0c';ctx.fill();ctx.strokeStyle='#555';ctx.lineWidth=1;ctx.stroke();ctx.strokeStyle='#242424';for(const line of view.grid){ctx.beginPath();ctx.moveTo(...line[0]);ctx.lineTo(...line[1]);ctx.stroke();}}
    for(const shadow of view.shadows||[]){ctx.beginPath();ctx.ellipse(...shadow.center,shadow.radius,shadow.radius*.35,0,0,Math.PI*2);ctx.fillStyle='rgba(0,0,0,'+shadow.opacity+')';ctx.fill();}
   for(const face of view.faces){
    const shade=Math.round(5+22*Math.max(0,dot(face.normal,unit([-.5,-.8,1]))));
    ctx.beginPath();face.points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle='rgb('+shade+','+shade+','+shade+')';ctx.fill();
    ctx.strokeStyle=edge;ctx.lineWidth=face.upper?2:1.25;ctx.shadowColor=edge;ctx.shadowBlur=success===null?0:2+2*(1+Math.sin(elapsed/180));ctx.stroke();ctx.shadowBlur=0;
    if(face.normal[2]>.12){ctx.save();ctx.clip();ctx.translate(...face.center);ctx.transform(...face.basis,0,0);ctx.fillStyle='#fff';ctx.font='600 '+Math.round(state?size*.036:Math.min(160,size)*.115)+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(face.number),0,0);ctx.restore();}
   }
    ctx.restore();
   }
  }
  draw();return Object.freeze({draw});
 }
 return Object.freeze({vertices,faces,orientation,apply,scene,rotateQuaternion,physicalScene,create});
});
