// Fuente reproducible de las secciones de la escultura, sin imágenes externas.
// node tools/horse-sculpt.cjs > horse-union-input.json
const C=require('../juego/mundo/fh-mundo-cosas');
const data={};
for(const detail of [true,false]){
  const r=C.horseRig({detail});
  data[detail?'high':'medium']=r.parts.flatMap((p,i)=>{
    const a=['breath','shoulder','leg','shin'].includes(p.kind)?p.list:['neck','head'].includes(p.kind)?p.list.slice(0,1):[];
    return C.put(a,{x:p.pivot[0],y:p.pivot[1],z:p.pivot[2],tip:p.rest||0}).map(s=>({part:i,faces:s.faces}));
  });
}
process.stdout.write(JSON.stringify(data));
