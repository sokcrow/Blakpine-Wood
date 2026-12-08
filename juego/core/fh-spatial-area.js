/* Geometría neutral en metros y coordenadas absolutas. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHSpatialArea=api;})(globalThis,function(){
 'use strict';const finite=Number.isFinite,epsilon=1e-7;
 const point=p=>!!p&&['x','y','z'].every(k=>finite(p[k]));
 const subtract=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
 const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,length=a=>Math.hypot(a.x,a.y,a.z);
 function unit(v){const d=point(v)&&length(v);if(!d)throw Error('SPATIAL_DIRECTION');return {x:v.x/d,y:v.y/d,z:v.z/d};}
 const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
 const distance=(a,b)=>point(a)&&point(b)?length(subtract(a,b)):Infinity;
 function create({shape,origin,direction={x:0,y:0,z:1},size,width,height,segments,areas}={}){
  if(shape==='union'){
   if(!Array.isArray(areas)||!areas.length||areas.length>64)throw Error('SPATIAL_AREA');
   const children=areas.map(create);return Object.freeze({contains:p=>children.some(c=>c.contains(p)),edges:()=>children.flatMap(c=>c.edges())});
  }
  if(shape==='wall'){
   if(!Array.isArray(segments)||!segments.length||segments.length>64||segments.some(s=>!Array.isArray(s)||s.length!==2||!s.every(point)))throw Error('SPATIAL_AREA');
   const children=segments.map(([a,b])=>create({shape:'line',origin:a,direction:subtract(b,a),size:distance(a,b),width,height}));
   return Object.freeze({contains:p=>children.some(c=>c.contains(p)),edges:()=>children.flatMap(c=>c.edges())});
  }
  if(!point(origin)||!['sphere','radius','cone','line','cube','cylinder'].includes(shape)||!finite(size)||size<=0||size>100000)throw Error('SPATIAL_AREA');
  const o={...origin},axis=unit(direction),right=unit(cross(Math.abs(axis.y)>.99?{x:1,y:0,z:0}:{x:0,y:1,z:0},axis)),up=cross(axis,right);
  const w=width??size,h=height??size;
  if(!finite(w)||w<=0||!finite(h)||h<=0)throw Error('SPATIAL_AREA');
  const world=(a,b,c)=>({x:o.x+axis.x*a+right.x*b+up.x*c,y:o.y+axis.y*a+right.y*b+up.y*c,z:o.z+axis.z*a+right.z*b+up.z*c});
  function contains(p){
   if(!point(p))return false;
   const d=subtract(p,o),a=dot(d,axis),b=dot(d,right),c=dot(d,up);
   if(shape==='sphere'||shape==='radius')return length(d)<=size+epsilon;
   if(shape==='cylinder')return Math.hypot(d.x,d.z)<=size+epsilon&&d.y>=-epsilon&&d.y<=h+epsilon;
   if(a<-epsilon||a>size+epsilon)return false;
   if(shape==='cone')return Math.hypot(b,c)<=a/2+epsilon;
   return Math.abs(b)<=w/2+epsilon&&Math.abs(c)<=h/2+epsilon;
  }
  function segmentInterval(from,to){
   if(!point(from)||!point(to))return null;
   const start=subtract(from,o),delta=subtract(to,from);let lo=0,hi=1;
   const clip=(value,change,min,max)=>{
    if(Math.abs(change)<1e-12)return value>=min-epsilon&&value<=max+epsilon;
    let a=(min-value)/change,b=(max-value)/change;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);return lo<=hi+epsilon;
   };
   if(shape==='sphere'||shape==='radius'||shape==='cylinder'){
    const cylinder=shape==='cylinder',a=cylinder?delta.x*delta.x+delta.z*delta.z:dot(delta,delta),
     b=2*(cylinder?start.x*delta.x+start.z*delta.z:dot(start,delta)),
     c=(cylinder?start.x*start.x+start.z*start.z:dot(start,start))-size*size;
    if(a<1e-14){if(c>epsilon)return null;}
    else {const disc=b*b-4*a*c;if(disc<0)return null;const root=Math.sqrt(disc);lo=Math.max(lo,(-b-root)/(2*a));hi=Math.min(hi,(-b+root)/(2*a));}
    if(cylinder&&!clip(start.y,delta.y,0,h))return null;
   }else{
    if(shape!=='cube'&&shape!=='line')throw Error('SPATIAL_SEGMENT_SHAPE');
    if(!clip(dot(start,axis),dot(delta,axis),0,size)||!clip(dot(start,right),dot(delta,right),-w/2,w/2)||!clip(dot(start,up),dot(delta,up),-h/2,h/2))return null;
   }
   if(lo>1||hi<0||lo>hi+epsilon)return null;
   return {lo:Math.max(0,lo),hi:Math.min(1,hi)};
  }
  function segmentEntry(from,to){
   const interval=segmentInterval(from,to);if(!interval)return null;
   const fraction=interval.lo,delta=subtract(to,from);
   return {x:from.x+delta.x*fraction,y:from.y+delta.y*fraction,z:from.z+delta.z*fraction,fraction};
  }
  function edges(){
   const lines=[],line=(a,b)=>lines.push([a,b]);
   if(shape==='sphere'||shape==='radius'||shape==='cylinder'){
    for(let plane=0;plane<(shape==='cylinder'?2:3);plane++)for(let i=0;i<48;i++){
     const at=t=>{const a=Math.cos(t)*size,b=Math.sin(t)*size;return shape==='cylinder'?{x:o.x+a,y:o.y+plane*h,z:o.z+b}:plane===0?{x:o.x+a,y:o.y+b,z:o.z}:plane===1?{x:o.x+a,y:o.y,z:o.z+b}:{x:o.x,y:o.y+a,z:o.z+b};};
     line(at(i*Math.PI/24),at((i+1)*Math.PI/24));
    }
    if(shape==='cylinder')for(let i=0;i<4;i++){const x=o.x+Math.cos(i*Math.PI/2)*size,z=o.z+Math.sin(i*Math.PI/2)*size;line({x,y:o.y,z},{x,y:o.y+h,z});}
   }else if(shape==='cone'){
    for(let i=0;i<48;i++){const at=j=>world(size,Math.cos(j*Math.PI/24)*size/2,Math.sin(j*Math.PI/24)*size/2);line(at(i),at(i+1));if(i%12===0)line(o,at(i));}
   }else{
    const corners=[0,size].flatMap(a=>[-w/2,w/2].flatMap(b=>[-h/2,h/2].map(c=>world(a,b,c))));
    for(let i=0;i<8;i++)for(const mask of [1,2,4])if((i^mask)>i)line(corners[i],corners[i^mask]);
   }
   return lines;
  }
  return Object.freeze({contains,edges,segmentEntry,segmentInterval});
 }
 return Object.freeze({point,distance,create});
});
