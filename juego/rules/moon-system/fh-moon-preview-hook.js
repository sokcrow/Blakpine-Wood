/* Vista Moon opt-in: monta reglas en el documento del motor común, no en otro mapa. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHMoonPreview = api;
})(globalThis, function () {
  'use strict';
  function patch(html, baseURL) {
    let doc = html;
    function once(before, after) {
      if (doc.split(before).length !== 2) throw Error('MOON_PREVIEW_HOOK_MISMATCH: ' + before.slice(0, 70));
      doc = doc.replace(before, after);
    }
    const files = ['fh-moon-duel.js', 'fh-moon-hud.js'];
    const prefix = './juego/rules/moon-system/';
    const tags = files.map(file => '<script src="' + new URL(prefix+file, baseURL).href + '"></'+'script>').join('');
    const style = '<link rel="stylesheet" href="' + new URL(prefix+'fh-moon-hud.css',baseURL).href + '">';
    const head=doc.indexOf('</head>');
    if(head<0)throw Error('MOON_PREVIEW_HEAD_MISSING');
    doc=doc.slice(0,head)+style+tags+doc.slice(head);
    once('let localSave=null;try{localSave=window.localStorage}catch{}','const localSave=null;');
    once('const saveProgress=()=>{','const saveProgress=()=>{return;');
    once('const fhHorror=window.FHShadowAI?.createRuntime({','const fhHorror=null&&window.FHShadowAI?.createRuntime({');
    once('const fhLegacySession=window.FHLegacyEngineSession.create({','const fhLegacySession=null&&window.FHLegacyEngineSession.create({');
    once('fhLegacySession.tick(dt);','fhLegacySession?.tick(dt);');
    for(const event of ['pagehide','beforeunload']){
      once("window.addEventListener('"+event+"',()=>fhLegacySession.close());",
        "window.addEventListener('"+event+"',()=>fhLegacySession?.close());");
    }
    // Reutiliza exactamente la consulta de visibilidad del motor que usa el texto espacial.
    const sight = /visible:\(x,z,f\)=>\{\n([^]*?return litPointVisible\(x,z,at,opaque,params\);\n)  \}/;
    const match = doc.match(sight);
    if (!match) throw Error('MOON_PREVIEW_SIGHT_MISSING');
    once(match[0],'visible:fhSharedPointVisible');
    once('window.FHLiveText?.configure({','function fhSharedPointVisible(x,z,f){\n'+match[1]+'}\nwindow.FHLiveText?.configure({');
    // La consulta física es la del motor; sólo se excluye el propio blanco del rayo de contacto.
    const walk=doc.match(/function fhNpcCanWalk\(f,x,z,planning=false\)\{[^]*?\n\}\n(?=function fhNpcOpenDoor)/)?.[0];
    if(!walk||!walk.includes('objects:furnitureColliders[f]'))throw Error('MOON_PREVIEW_CONTACT_MISSING');
    once(walk,walk.replace('planning=false)','planning=false,objects=furnitureColliders[f])')
      .replace('objects:furnitureColliders[f]','objects'));
    const state = `
const fhMoonTargets=window.FHTrainingDummyRuntime;
window.FHMoonPractice=window.FHMoonHUD.mount({
 readTargets:()=>fhMoonTargets.list().map(unit=>({id:unit.id,position:fhMoonTargets.position(unit.id)})),
 readPlayer:()=>({floor:currentFloor,x:user.x,z:user.z}),
 checkTarget:id=>{
  const p=fhMoonTargets.position(id);
  if(!p||p.floor!==currentFloor)return {allowed:false,reason:'Otro piso'};
  if(stairTravel||occupiedShaft())return {allowed:false,reason:'En tránsito'};
  const distance=Math.hypot(p.x-user.x,p.z-user.z);
  if(distance>CELL*2)return {allowed:false,reason:'Fuera de alcance'};
  if(!fhSharedPointVisible(p.x,p.z,p.floor))return {allowed:false,reason:'Sin visibilidad'};
  const steps=Math.max(1,Math.ceil(distance/Math.max(.05,PLAYER_RADIUS/2)));
  const objects=furnitureColliders[p.floor].filter(c=>c.id!==id);
  for(let i=1;i<steps;i++){
   const t=i/steps;
   if(!fhNpcCanWalk(p.floor,user.x+(p.x-user.x)*t,user.z+(p.z-user.z)*t,false,objects))
    return {allowed:false,reason:'Paso bloqueado'};
  }
  return {allowed:true,reason:'En alcance'};
 }
});
`;
    once('const tex={},loader=new THREE.TextureLoader();',state+'\nconst tex={},loader=new THREE.TextureLoader();');
    return doc;
  }
  return Object.freeze({patch});
});
