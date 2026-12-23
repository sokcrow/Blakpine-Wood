/* Instalación verificable en el documento que ejecuta el motor (no en un espejo). */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHMultimodeSaveHook = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Una sola versión para todos los scripts del motor D&D. Cambiarla en cada entrega
  // que toque alguno: así el teléfono nunca mezcla módulos viejos con nuevos.
  const BUILD = '20261224-lumen103';
  // Se ejecuta en el onerror de un <script>: pide el archivo otra vez, sin adelantar a los que siguen.
  function retryScript(tag) {
    for (var i = 0; i < 3; i++) {
      var ask = new XMLHttpRequest();
      try { ask.open('GET', tag.src + (tag.src.indexOf('?') < 0 ? '?' : '&') + 'otra=' + i, false); ask.send(); } catch (e) { continue; }
      if (ask.status === 200 && ask.responseText) { (0, eval)(ask.responseText); return true; }
    }
    console.error('[Lumen] No se pudo bajar ' + tag.src); return false;
  }
  function patch(documentHtml, baseURL) {
    if (typeof documentHtml !== 'string') throw Error('SAVE_ENGINE_DOCUMENT_MISSING');
    let doc = documentHtml;
    function once(before, after) {
      const count = doc.split(before).length - 1;
      if (count !== 1) throw Error('SAVE_ENGINE_HOOK_MISMATCH:' + count + ':' + before.slice(0, 52));
      doc = doc.replace(before, after);
    }
    const legacyKey = doc.includes('const SAVE_KEY=fhRoofSaveKey;')
      ? 'fhRoofSaveKey' : 'ForestShared.gameSaveKey(DATA)';
    const storage = 'let localSave=null;try{localSave=window.localStorage}catch{}';
    once('const SAVE_KEY='+legacyKey+';\n'+storage,
      `${storage}
const fhCombatAdapter=DATA.__multimodeSave?
 window.FHMultimodeCombatAdapters?.[DATA.__multimodeSave.identity.rulesetId]:null;
if(DATA.__multimodeSave&&(fhCombatAdapter?.status!=='implemented'||
 fhCombatAdapter?.contract!=='blakpine-combat-adapter-v1'||
 fhCombatAdapter?.rulesetId!==DATA.__multimodeSave.identity.rulesetId||
 typeof fhCombatAdapter?.evaluate!=='function'))throw Error('SAVE_COMBAT_ADAPTER_UNAVAILABLE');
const fhMultimode=DATA.__multimodeSave?window.FHMultimodePersistence.create({
 role:'frame',identity:DATA.__multimodeSave.identity,
 sessionId:DATA.__multimodeSave.sessionId,
 adapter:window.FHMultimodeSaveAdapters?.[DATA.__multimodeSave.identity.rulesetId],
 storage:localSave,
 send:message=>{if(window.parent!==window)window.parent.postMessage(message,'*')}
}):null;
const SAVE_KEY=fhMultimode?fhMultimode.key:${legacyKey};`);
    const saved = 'const fhSavedState=readGameSave(localSave,SAVE_KEY,DATA.__runtimeSave);';
    const backup = 'const fhBackupState=readGameSave(null,SAVE_KEY,DATA.__runtimeSave);';
    const legacyRestored='const restored=DATA.__runtimeCharacter?.id?(fhSavedState?.characterId===DATA.__runtimeCharacter.id?fhSavedState:fhBackupState?.characterId===DATA.__runtimeCharacter.id?fhBackupState:null):fhSavedState;';
    once([saved,backup,legacyRestored].join('\n'),
      `const restored=fhMultimode?fhMultimode.restore(DATA,DATA.__multimodeSave.backupRaw):(()=>{
${saved}
${backup}
${legacyRestored}
return restored;
})();`);
    once('const fhIncomingCharacter=DATA.__runtimeCharacter;',
      'const fhIncomingCharacter=fhMultimode?null:DATA.__runtimeCharacter;');
    once('const result=writeGameSave(localSave,SAVE_KEY,GameState);',
      'if(fhMultimode){fhMultimode.write(GameState,DATA);return;}const result=writeGameSave(localSave,SAVE_KEY,GameState);');
    once("if(window.parent!==window)window.parent.postMessage({type:'FOREST_CHARACTER_DEATH',characterId:GameState.characterId},'*');",
      "if(fhMultimode){fhMultimode.write(GameState,DATA);if(window.parent!==window)window.parent.postMessage({type:'FOREST_MULTIMODE_DEATH',sessionId:fhMultimode.sessionId},'*');}\n  else if(window.parent!==window)window.parent.postMessage({type:'FOREST_CHARACTER_DEATH',characterId:GameState.characterId},'*');");
    // CCTV y servicios deben completar sus parches antes de aplicar esta política.
    for(const [runtime,module] of [['FHComputerRuntime','FHComputer'],['FHDeliveryRuntime','FHDelivery']]){
      const anchor='window.'+runtime+'=window.'+module+'?.createRuntime({';
      if(doc.includes(anchor))once(anchor,'window.'+runtime+
        "=(DATA.__multimodeSave?.identity.rulesetId!=='dnd'||DATA.dndModules?.modernity===true?window."+module+':null)?.createRuntime({');
    }
    // Si la red corta un archivo, se pide otra vez ahí mismo y en orden: con un módulo de menos la mesa no aparece.
    const retry = '<script>window.fhRetryScript=' + retryScript.toString() + ';</' + 'script>';
    const scripts = ['core/fh-session-coordinator.js','core/fh-multimode-save-identity.js','core/fh-multimode-persistence.js','core/fh-combat-target-port.js','rules/dnd/fh-dnd-damage-ui.js','rules/dnd/fh-dnd-rules.js','rules/dnd/fh-dnd-content-2014.js','rules/dnd/fh-dnd-extra-spell-data.js','rules/dnd/fh-dnd-extra-spell-strings.js','rules/dnd/fh-dnd-spell-rules.js','rules/dnd/fh-dnd-doors.js','rules/dnd/fh-dnd-locks.js','rules/dnd/fh-dnd-buffs.js','rules/dnd/fh-dnd-vision.js','rules/dnd/fh-dnd-goap.js','rules/dnd/fh-dnd-life.js','rules/dnd/fh-dnd-vigia.js','rules/dnd/fh-dnd-economy.js','assets/fh-water-bodies.js','assets/fh-vfx.js','assets/fh-lockables.js','assets/fh-mechanisms.js','rules/dnd/fh-dnd-supplements.js','rules/dnd/fh-dnd-supplement-strings.js','rules/dnd/fh-dnd-backgrounds.js','rules/dnd/fh-dnd-background-strings.js','rules/dnd/fh-dnd-starting-equipment.js','rules/dnd/fh-dnd-starting-equipment-strings.js','rules/dnd/fh-dnd-expanded-feats.js','rules/dnd/fh-dnd-expanded-feat-strings.js','rules/dnd/fh-dnd-feats.js','rules/dnd/fh-dnd-feat-strings.js','rules/dnd/fh-dnd-capacities.js','rules/dnd/fh-dnd-origin-culture.js','rules/dnd/fh-dnd-races.js','rules/dnd/fh-dnd-ability-methods.js','rules/dnd/fh-dnd-race-strings.js','rules/dnd/fh-dnd-rules-strings.js','rules/dnd/fh-dnd-arms.js','rules/dnd/fh-dnd-sheet.js','rules/dnd/fh-dnd-content-strings.js','rules/dnd/fh-dnd-subclasses.js','rules/dnd/fh-dnd-subclass-strings.js','rules/dnd/fh-dnd-progression.js','rules/dnd/fh-dnd-creator-model.js','rules/dnd/fh-dnd-quick-heroes.js','rules/dnd/fh-dnd-level-strings.js','rules/dnd/fh-dnd-experience.js','rules/dnd/fh-dnd-creature-trait-data.js','rules/dnd/fh-dnd-creature-traits.js','rules/dnd/fh-dnd-creature-trait-strings.js','rules/dnd/fh-dnd-combat.js','rules/dnd/fh-dnd-spell-actions.js','rules/dnd/fh-dnd-bestiary.js','rules/dnd/fh-dnd-bestiary-strings.js','rules/dnd/fh-dnd-bestiary-action-strings.js','rules/dnd/fh-dnd-creature-spell-reference.js','rules/dnd/fh-dnd-spell-help.js','rules/dnd/fh-dnd-tongues.js','assets/fh-dnd-creature-trait-ui.js','assets/fh-dnd-bestiary-ui.js','assets/fh-dnd-encounter-ui.js','rules/dnd/fh-dnd-map-modules.js','rules/dnd/fh-dnd-save-adapter.js','assets/fh-dnd-character-strings.js','rules/dnd/fh-dnd-strings.js','rules/dnd/fh-dnd-clock.js','rules/dnd/fh-dnd-combat-overhead-strings.js','rules/dnd/fh-dnd-combat-overhead.js','rules/dnd/fh-dnd-roll-strings.js','vendor/cannon-es-0.20.0.js','rules/dnd/fh-dnd-d20-renderer.js','rules/dnd/fh-dnd-dice-physics.js','rules/dnd/fh-dnd-roll-ui.js','rules/dnd/fh-dnd-target-strings.js','rules/dnd/fh-dnd-target-feedback.js','rules/dnd/fh-dnd-focus.js','rules/dnd/fh-dnd-ciphers.js','rules/dnd/fh-dnd-scene-feats.js','rules/dnd/fh-dnd-expedition-feats.js','rules/dnd/fh-dnd-keen-mind.js','rules/dnd/fh-dnd-fey-step.js','rules/dnd/fh-dnd-grapple.js','rules/dnd/fh-dnd-participants.js','rules/dnd/fh-dnd-party-feats.js','rules/dnd/fh-dnd-ancestry-combat.js','rules/dnd/fh-dnd-movement-feats.js','assets/fh-dnd-expanded-feat-ui.js','rules/dnd/fh-dnd-npc.js','rules/dnd/fh-dnd-creature-tactics.js','rules/dnd/fh-dnd-creature-kit.js','rules/dnd/fh-dnd-legendary.js','rules/dnd/fh-dnd-cataclysm.js','rules/dnd/fh-dnd-walls.js','rules/dnd/fh-dnd-grab.js','rules/dnd/fh-dnd-possess.js','rules/dnd/fh-dnd-control.js','rules/dnd/fh-dnd-scenery.js','rules/dnd/fh-dnd-forms.js','rules/dnd/fh-dnd-jar.js','rules/dnd/fh-dnd-director.js','rules/dnd/fh-dnd-class-actions.js','rules/dnd/fh-dnd-tokens.js','rules/dnd/fh-dnd-actors.js','rules/dnd/fh-dnd-story-text.js','rules/dnd/fh-dnd-story-script.js','rules/dnd/fh-dnd-story.js','rules/dnd/fh-dnd-story-stage.js','rules/dnd/fh-dnd-story-desk.js','rules/dnd/fh-dnd-story-ui.js','rules/dnd/fh-dnd-table.js','rules/dnd/fh-dnd-engine.js']
      .map(file => '<script onerror="fhRetryScript(this)" src="' + new URL('./juego/' + file + '?v=' + BUILD, baseURL).href + '"></' + 'script>').join('');
    // La ficha tiene estilos propios: no depender del HUD Legacy retirado.
    const sheetStyle='<link rel="stylesheet" href="'+new URL('./juego/assets/fh-dnd-guided-creator.css?v='+BUILD,baseURL).href+'">'+
      '<link rel="stylesheet" href="'+new URL('./juego/rules/dnd/fh-dnd-combat-overhead.css?v='+BUILD,baseURL).href+'">'+
      '<link rel="stylesheet" href="'+new URL('./juego/rules/dnd/fh-dnd-target-feedback.css?v='+BUILD,baseURL).href+'">'+
      '<link rel="stylesheet" href="'+new URL('./juego/rules/dnd/fh-dnd-sheet.css?v='+BUILD,baseURL).href+'">'+
      '<link rel="stylesheet" href="'+new URL('./juego/rules/dnd/fh-dnd-roll-ui.css?v='+BUILD,baseURL).href+'">'+
      '<link rel="stylesheet" href="'+new URL('./juego/rules/dnd/fh-dnd-table.css?v='+BUILD,baseURL).href+'">';
    const adapters = '<script>window.FHPersonajesURL=' + JSON.stringify(new URL('./juego/personajes/fh-personajes.js?v=' + BUILD, baseURL).href) + ';window.FHMultimodeCombatAdapters=Object.freeze({dnd:window.FHDndCombat});\n' +
      'window.FHMultimodeSaveAdapters=Object.freeze({dnd:window.FHDndSaveAdapter});</' + 'script>';
    if(doc.includes('GameState.horror=structuredClone(restored?.horror||DATA.initialGameState?.horror||{});')){
      once('GameState.horror=structuredClone(restored?.horror||DATA.initialGameState?.horror||{});',
       "if(DATA.__multimodeSave?.identity.rulesetId!=='dnd')GameState.horror=structuredClone(restored?.horror||DATA.initialGameState?.horror||{});");
    }
    if(doc.includes('const fhLegacySession=window.FHLegacyEngineSession.create({')){
       // No crear ni activar la IA de Sombras al iniciar una sesión DnD.
       once('const fhHorror=window.FHShadowAI?.createRuntime({',
        "const fhHorror=DATA.__multimodeSave?.identity.rulesetId==='dnd'?null:window.FHShadowAI?.createRuntime({");
      once('const fhLegacySession=window.FHLegacyEngineSession.create({',
        "const fhWorldClearTrainingLine=(a,b)=>{\n"+
         " if(a.floor!==b.floor)return false;\n"+
         " const distance=Math.hypot(b.x-a.x,b.z-a.z);\n"+
         " const steps=Math.max(1,Math.ceil(distance/.05));\n"+
         " for(let i=0;i<=steps;i++){const t=i/steps;\n"+
         "  if(!fhNpcCanWalk(a.floor,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,false))return false;\n"+
         " }return true;\n"+
         "};\n"+
         "let fhOpportunityMarker=null;\n"+
         "const fhDndOpportunityMap={\n"+
         " start(p){const offsets=[[1,0],[-1,0],[0,1],[0,-1]];for(const [x,z] of offsets){const at={floor:p.floor,x:p.x+x*1.2192,z:p.z+z*1.2192};const far={floor:p.floor,x:p.x+x*4.2672,z:p.z+z*4.2672};if(fhWorldClearTrainingLine(p,at)&&fhWorldClearTrainingLine(at,far))return at;}for(const [x,z] of offsets){const at={floor:p.floor,x:p.x+x*1.2192,z:p.z+z*1.2192};if(fhWorldClearTrainingLine(p,at))return at;}return null;},\n"+
         " canTraverse(a,b,mode){return mode==='teleport'?a.floor===b.floor&&fhNpcCanWalk(b.floor,b.x,b.z,false):fhWorldClearTrainingLine(a,b);},\n"+
         " canSee:fhWorldClearTrainingLine,\n"+
         " readHead:()=>fhOpportunityMarker?.visible&&fhOpportunityMarker.parent===stories[currentFloor]?window.FHMoodFearUI?.project(THREE,cam,renderer,fhOpportunityMarker.localToWorld(new THREE.Vector3(0,1.5,0))):null,\n"+
         " render(p){if(!p){if(fhOpportunityMarker)fhOpportunityMarker.visible=false;return;}if(!stories[p.floor])return;\n"+
         "  if(!fhOpportunityMarker){fhOpportunityMarker=new THREE.Group();const token=new THREE.Mesh(new THREE.CylinderGeometry(.23,.35,1,12),new THREE.MeshLambertMaterial({color:0x824334}));token.position.y=.5;fhOpportunityMarker.add(token);const head=new THREE.Mesh(new THREE.SphereGeometry(.18,12,8),new THREE.MeshLambertMaterial({color:0x7e9149}));head.position.y=1.1;fhOpportunityMarker.add(head);}\n"+
         "  if(fhOpportunityMarker.parent!==stories[p.floor])stories[p.floor].add(fhOpportunityMarker);fhOpportunityMarker.visible=true;fhOpportunityMarker.position.set(p.x,0,p.z);},\n"+
         "};\n"+
         "const fhDndTargetPort=window.FHCombatTargetPort.create({\n"+
         " readRuntime:()=>window.FHTrainingDummyRuntime,\n"+
         " maxDistanceMeters:CELL,\n"+
         " canContact:fhWorldClearTrainingLine,canSee:fhWorldClearTrainingLine\n"+
         "});\n"+
         "const fhLegacySession=DATA.__multimodeSave?.identity.rulesetId==='dnd'?\n"+
        "window.FHDndEngine.create({\n"+
        " targetPort:fhDndTargetPort,gameState:GameState,\n"+
        " time:fhDndClock,practiceMap:fhDndOpportunityMap,\n"+
        " teleportWorld:{\n"+
        "  handDoors(p){if(!p||p.floor!==currentFloor)return [];return doorList[currentFloor].filter(d=>d.family==='single'&&!d.locked&&!(d.stairBlockFlag&&GameState.flags[d.stairBlockFlag])&&ForestShared.distanceToSegment(p.x,p.z,d.block)<=1.524+1e-8&&ForestShared.pointInSight(d.cx,d.cz,p,sightWalls[currentFloor],2)).map(d=>({id:d.id,label:'Puerta '+d.id,open:d.open}));},\n"+
        "  handDoor(p,id){if(!this.handDoors(p).some(d=>d.id===id))return false;const d=doorList[currentFloor].find(d=>d.id===id);d.open=d.open!==true;d.target=doorTarget(d);visibilityDirty=true;roomLightsDirty=true;rememberDoor(d);return true;},\n"+
        "  canSee(a,b){if(a.floor!==b.floor||a.floor!==currentFloor)return false;const at=eyeLocation(),now=performance.now();let s=this.fhSight;if(!s||visibilityDirty||s.f!==currentFloor||now-s.t>150||now<s.t||Math.abs(at.x-s.at.x)>.02||Math.abs(at.z-s.at.z)>.02){const params=sightParameters(),opaque=fhForestSight(currentFloor,sightWalls[currentFloor].slice());for(const d of doorList[currentFloor])if(!d.transparent&&!d.passable)opaque.push(d.block);for(const e of elevatorPortals[currentFloor]){const c=e.shaftId?elevatorSystem.get(e.shaftId)?.cabin:null;if(c?.floor!==currentFloor||c?.phase!=='open')opaque.push(e.block);}params.sources=lighting.sourcesNear(roomLampEntries,currentFloor,at.x,at.z,LOOK_RADIUS,7.2,4);s=this.fhSight={t:now,f:currentFloor,at:{x:at.x,z:at.z},params,opaque};}const q=Math.hypot(b.x-at.x,b.z-at.z)<.5?a:b;return litPointVisible(q.x,q.z,s.at,s.opaque,s.params);},\n"+
        "  canOccupy(p){return !playerPose.occupied&&p.floor===currentFloor&&canWalk(p.x,p.z)&&!fhDndTargetPort.list().some(t=>t.floor===p.floor&&Math.hypot(t.x-p.x,t.z-p.z)<PLAYER_RADIUS+.35);},\n"+
        "  pick(x,y){const r=renderer.domElement.getBoundingClientRect();if(!r.width||!r.height||x<r.left||x>r.right||y<r.top||y>r.bottom)return null;const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),cam);const p=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-floorElev[currentFloor]),new THREE.Vector3());return p?{floor:currentFloor,x:p.x,z:p.z}:null;},\n"+
        "  project(p){return p?.floor===currentFloor?window.FHMoodFearUI?.project(THREE,cam,renderer,new THREE.Vector3(p.x,floorElev[currentFloor]+.05,p.z)):null;},\n"+
        "  walkFeet(dx,dz){if(playerPose.occupied||occupiedShaft()||stairTravel)return 0;const m=walk(dx*.3048,dz*.3048,false,true);if(m>0){visibilityDirty=true;roomLightsDirty=true;GameState.player={...GameState.player,floorId:DATA.floors[currentFloor].id,x:user.x,z:user.z};}return m;},\n"+
        "  move(p){const previous={...user},saved=GameState.player;user.x=p.x;user.z=p.z;user.vx=user.vz=0;GameState.player={...saved,x:p.x,z:p.z};visibilityDirty=true;roomLightsDirty=true;return ()=>{Object.assign(user,previous);GameState.player=saved;visibilityDirty=true;roomLightsDirty=true;};}\n"+
        " },\n"+
        " participantMap:(()=>{const models=new Map();const colors={ally:0x338a80,neutral:0xc2a34f,hostile:0xa64e51};let gleam=null;window.FHDndActorsRuntime?.clear();const fhActors=window.FHDndActorsRuntime=window.FHDndActors?.create({THREE,blocked:(floor,a,b)=>!fhWorldClearTrainingLine({floor,x:a.x,z:a.z},{floor,x:b.x,z:b.z})})||null;\n"+
        " function renderGleam(p){if(!p||!stories[p.floor]){if(gleam)gleam.visible=false;return 0;}const xyz=[],reach=9.144,param=(p,a,b)=>{const x=a.x*CELL-p.x,z=a.y*CELL-p.z,dx=(b.x-a.x)*CELL,dz=(b.y-a.y)*CELL,d=dx*dx+dz*dz;if(!d)return null;const m=x*dx+z*dz,disc=m*m-d*(x*x+z*z-reach*reach);if(disc<=0)return null;const lo=Math.max(0,(-m-Math.sqrt(disc))/d),hi=Math.min(1,(-m+Math.sqrt(disc))/d);return hi>lo?[p.x+x+lo*dx,p.z+z+lo*dz,p.x+x+hi*dx,p.z+z+hi*dz]:null;};\n"+
        "  for(const item of DATA.floors[p.floor]?.items||[]){if(!['wall','door'].includes(item.type)||!item.a||!item.b)continue;const line=param(p,item.a,item.b);if(!line)continue;const [x,z,u,v]=line,h=Math.min(4.0,Math.max(.4,(item.heightFt||10)*.3048));xyz.push(x,.07,z,u,.07,v,x,h,z,u,h,v);if(Math.hypot(x-p.x,z-p.z)<reach-.01)xyz.push(x,.07,z,x,h,z);if(Math.hypot(u-p.x,v-p.z)<reach-.01)xyz.push(u,.07,v,u,h,v);}\n"+
        "  if(!gleam){gleam=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x77cfff,transparent:true,opacity:.28,depthTest:false,depthWrite:false}));gleam.renderOrder=18;}\n"+
        "  if(gleam.parent!==stories[p.floor])stories[p.floor].add(gleam);gleam.geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));gleam.frustumCulled=false;gleam.visible=xyz.length>0;return xyz.length/6;}return {\n"+
        " render(rows,origin){const lines=renderGleam(origin);let spectra=0;for(const [id,group]of models)if(!rows.some(row=>row.id===id)){fhActors?.leave(id);group.parent?.remove(group);group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});models.delete(id);}for(const row of rows){const p=row.position;if(!stories[p.floor])continue;let group=models.get(row.id);const TK=window.FHDndTokens;if(TK){if(row.spectral===true)spectra++;if(group&&group.userData.token!==TK.keyOf(row)){fhActors?.detach(row.id);TK.dispose(group);group=null;}if(!group){group=TK.build(THREE,document,row,colors);models.set(row.id,group);}if(group.parent!==stories[p.floor])stories[p.floor].add(group);const fhY=(row.lift||0)-(window.FHWaterRuntime?.sinkM?.(p.floor,p.x,p.z,1.33)||0);if(fhActors){fhActors.place(group,row,fhY,row.color?parseInt(row.color.slice(1),16):colors[row.relation]||colors.neutral);continue;}group.position.set(p.x,fhY,p.z);group.visible=row.alive&&row.seen!==false;continue;}if(!group){group=new THREE.Group();const body=new THREE.Mesh(new THREE.CylinderGeometry(.22,.33,1.05,10),new THREE.MeshLambertMaterial({color:(row.color?parseInt(row.color.slice(1),16):colors[row.relation])}));body.position.y=.53;group.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),new THREE.MeshLambertMaterial({color:0xdcc8a9}));head.position.y=1.16;group.add(head);models.set(row.id,group);}if(group.parent!==stories[p.floor])stories[p.floor].add(group);group.position.set(p.x,(row.lift||0)-(window.FHWaterRuntime?.sinkM?.(p.floor,p.x,p.z,1.33)||0),p.z);group.visible=row.alive&&row.seen!==false;const ghost=row.spectral===true;if(ghost)spectra++;if(group.userData.spectral!==ghost||group.userData.relation!==row.relation||group.userData.color!==row.color){group.userData.spectral=ghost;group.userData.relation=row.relation;group.userData.color=row.color;group.children.forEach((part,index)=>{if(part.userData.fhName)return;part.renderOrder=ghost?20:0;part.material.color.setHex(ghost?0x8bd8ff:index?0xdcc8a9:(row.color?parseInt(row.color.slice(1),16):colors[row.relation]));part.material.transparent=ghost;part.material.opacity=ghost?.58:1;part.material.depthTest=!ghost;part.material.depthWrite=!ghost;part.material.needsUpdate=true;});}const fhName=row.name||'';if((group.userData.name||'')!==fhName){group.userData.name=fhName;const oldName=group.children.find(o=>o.userData.fhName);if(oldName){group.remove(oldName);oldName.material.map?.dispose();oldName.material.dispose();}if(fhName){const cv=document.createElement('canvas');cv.width=512;cv.height=96;const cx=cv.getContext('2d');cx.font='600 44px Georgia,serif';cx.textAlign='center';cx.textBaseline='middle';cx.lineWidth=10;cx.strokeStyle='rgba(5,5,5,.85)';cx.strokeText(fhName,256,48,500);cx.fillStyle='#f4d493';cx.fillText(fhName,256,48,500);const tex=new THREE.CanvasTexture(cv);const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));tag.userData.fhName=true;tag.renderOrder=30;tag.scale.set(1.6,.3,1);tag.position.y=1.62;group.add(tag);}}}renderer.domElement.dataset.fhSpectralCreatures=String(spectra);renderer.domElement.dataset.fhSeenCreatures=String(rows.filter(r=>r.alive&&r.seen!==false).length);renderer.domElement.dataset.fhSpectralEdges=String(lines);},\n"+
        " readHead(id){const g=models.get(id);return g?.visible&&g.parent===stories[currentFloor]?window.FHMoodFearUI?.project(THREE,cam,renderer,g.localToWorld(new THREE.Vector3(0,g.userData.top||1.5,0))):null;},\n"+
        " canReach:fhWorldClearTrainingLine,\n"+
        " clear(){fhActors?.clear();if(window.FHDndActorsRuntime===fhActors)window.FHDndActorsRuntime=null;if(gleam){gleam.parent?.remove(gleam);gleam.geometry.dispose();gleam.material.dispose();gleam=null;}delete renderer.domElement.dataset.fhSpectralCreatures;delete renderer.domElement.dataset.fhSpectralEdges;for(const g of models.values()){g.parent?.remove(g);g.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}models.clear();}\n"+
        " };})(),\n"+        " readWebContext:(actorId,targetId,p)=>{const source=window.FHTrainingDummyRuntime?.position(actorId);if(targetId!=='player'||!source||source.floor!==p.floor)return null;return {distanceFt:Math.hypot(source.x-p.x,source.z-p.z)/.3048,visible:fhWorldClearTrainingLine(source,p)};},\n"+
        " readTargetHead:id=>{const unit=fhDndTargetPort.read(id),model=window.FHTrainingDummyRuntime?.visual(id);if(!model||unit?.floor!==currentFloor)return null;return window.FHMoodFearUI?.project(THREE,cam,renderer,model.localToWorld(new THREE.Vector3(0,1.8,0)));},\n"+
        " readHead:()=>window.FHMoodFearUI?.project(THREE,cam,renderer,hero.localToWorld(new THREE.Vector3(0,HERO_H+.25,0))),\n"+
        " setStatusView:view=>window.FHPlayerMenu?.setStatusView(view),\n"+
        " identity:DATA.__multimodeSave.identity,sessionId:DATA.__multimodeSave.sessionId,\n"+
        " readMinute:()=>window.FHWeatherCore?.absoluteMinute(GameState.clock)??GameState.clock?.minutes,\n"+
        " readYaw:()=>yaw,\n"+
        " readPlayer:()=>({floor:currentFloor,x:user.x,z:user.z,\n"+
        "  sleeping:window.FHSleep?.status()?.stage==='asleep',inElevator:!!occupiedShaft(),anchored:!!GameState.hidden,\n"+
        "  inactive:!!window.FHSleep?.status()?.unconscious}),\n"+
        " save:()=>saveProgress(),notice\n"+
        "}):window.FHLegacyEngineSession.create({");
      once('window.FHLegacyCombatSession=fhLegacySession;',
        "window.FHLegacyCombatSession=fhLegacySession;\n"+
        "if(DATA.__multimodeSave?.identity.rulesetId==='dnd')window.FHDndCombatSession=fhLegacySession;");
    }else if(doc.includes('const fhHorror=window.FHShadowAI?.createRuntime({')){
      throw Error('DND_ENGINE_COMBAT_HOOK_MISMATCH');
    }
    if(doc.includes('const GameState=createGameState(restored||DATA.initialGameState);')){
      once('const GameState=createGameState(restored||DATA.initialGameState);',
        "const GameState=createGameState(restored||DATA.initialGameState);\n"+
        "if(fhMultimode?.identity.rulesetId==='dnd')GameState.dnd=structuredClone(restored.dnd);");
    }
    // Sólo el documento completo tiene clima/movimiento; las herramientas de guardado
    // también usan este adaptador sin arrancar el motor 3D.
    const weatherAnchor='const fhWeather=window.FHWeatherCore?.createRuntime({gameState:GameState,config:DATA.weather||{}});';
    if(doc.includes(weatherAnchor)){
      once("if(fhMultimode?.identity.rulesetId==='dnd')GameState.dnd=structuredClone(restored.dnd);",
       "if(fhMultimode?.identity.rulesetId==='dnd')GameState.dnd=structuredClone(restored.dnd);\n"+
       "const fhDndClock=fhMultimode?.identity.rulesetId==='dnd'?window.FHDndClock.create({\n"+
       " gameState:Object.assign(GameState,{dndTime:structuredClone(restored?.dndTime||{})}),\n"+
       " readSpeed:()=>window.FHDndCombat.movementSpeed(GameState.dnd.player),\n"+
       " beforeAdvance:()=>window.FHMedievalRuntime?.tick(),\n"+
       " changed:persist=>{window.FHMedievalRuntime?.tick();visibilityDirty=true;roomLightsDirty=true;if(persist)try{saveProgress();}catch(error){console.error('[DnD] Guardado del reloj:',error);}}\n"+
       "}):null;window.FHDndTime=fhDndClock;");
      once(" return peeking?{base:1.524,dim:1.524,beam:0,angle:0}:{...r,base:1.524,dim:1.524};",
       " const fhAura=!peeking&&window.FHDndCombat?.flamesActive(GameState.dnd?.player);\n return peeking?{base:1.524,dim:1.524,beam:0,angle:0}:fhAura?{...r,base:9.144,dim:18.288,phlegethosRange:18.288}:{...r,base:1.524,dim:1.524};");
      once("  const t=ForestShared.sightRayDistance(at.x,at.z,dir,opaque,visionNatural?.visionRadius(LOOK_RADIUS)??LOOK_RADIUS)+.075;",
       "  const t=ForestShared.sightRayDistance(at.x,at.z,dir,opaque,Math.max(visionNatural?.visionRadius(LOOK_RADIUS)??LOOK_RADIUS,params.phlegethosRange||0))+.075;");
      once(" paintGradient(at.x,at.z,params.base,params.dim||2.4384,.5,STEPS);",
       " paintGradient(at.x,at.z,params.base,params.dim||2.4384,params.phlegethosRange?1:.5,STEPS);");
      once(" updateRoomLighting(now);",
       " const fhGlowing=window.FHDndCombat?.flamesActive(GameState.dnd?.player)===true;\n"+
       " const fhGlowLamp=roomDynamicLights[roomDynamicLights.length-1];\n"+
       " if(GameState.dnd&&frame.fhGlowing!==fhGlowing){frame.fhGlowing=fhGlowing;roomLightsDirty=true;visibilityDirty=true;fhGlowLamp.color.setHex(fhGlowing?0xff702f:0xffd6a3);fhGlowLamp.distance=fhGlowing?18.288:7.2;}\n"+
       " updateRoomLighting(now);\n"+
       " if(fhGlowing){fhGlowLamp.intensity=3.6;fhGlowLamp.position.set(user.x,lightBase+1.2,user.z);}");
      once(" if(mode==='walk'&&t)t.offset.x=(Math.floor(walkDistance*3.55)%8)/8;",
       " const fhFaded=!!(globalThis.FHDndCombat?.invisible(GameState.dnd?.player));if(GameState.dnd&&frame.fhFaded!==fhFaded){frame.fhFaded=fhFaded;heroMaterial.transparent=fhFaded;heroMaterial.depthWrite=!fhFaded;heroMaterial.opacity=fhFaded?.43:1;heroMaterial.needsUpdate=true;}if(fhFaded)shadow.visible=false;\n"+
       " if(mode==='walk'&&t)t.offset.x=(Math.floor(walkDistance*3.55)%8)/8;");
      once(weatherAnchor,"const fhWeather=window.FHWeatherCore?.createRuntime({gameState:GameState,config:fhDndClock?{...(DATA.weather||{}),advanceClock:false}:DATA.weather||{}});");
      once('window.FHUnifiedSleep?.before(GameState);', 'if(!fhDndClock)window.FHUnifiedSleep?.before(GameState);');
      once('window.FHUnifiedSleep?.after(GameState);', 'if(!fhDndClock)window.FHUnifiedSleep?.after(GameState);');
      if(doc.includes('const fhMedievalRuntime=')){
        once('clock:()=>window.FHMedievalLighting.absoluteMinute(GameState.clock),',
         'clock:()=>fhDndClock?fhDndClock.minute():window.FHMedievalLighting.absoluteMinute(GameState.clock),');
        once('if(result.ok)saveProgress();else notice(window.FH_MEDIEVAL_LIGHT_TEXT',
         'if(result.ok){fhDndClock?.action();saveProgress();}else notice(window.FH_MEDIEVAL_LIGHT_TEXT');
        once('if(fhMedievalRuntime.drop()){notice(', 'if(fhMedievalRuntime.drop()){fhDndClock?.action();notice(');
      }
      // Visión en la oscuridad 5e: en oscuridad se ve como en penumbra, en escala de grises, hasta su alcance.
      // La máscara de visión guarda luz real en G/B y visión sin luz en R; el shader desatura donde falta luz.
      once("function sightParameters(){",
       "function sightParameters(){const fhP=fhBaseSightParameters();if(!peeking&&GameState.dnd){const fhS=window.FHDndVision?.radii(GameState.dnd.player,CELL);if(fhS){fhP.darkvision=fhS.dark;fhP.devilsSight=fhS.devil;}}return fhP;}\nfunction fhBaseSightParameters(){");
      once("params.phlegethosRange||0))+.075;","params.phlegethosRange||0,params.darkvision||0,params.devilsSight||0))+.075;");
      once("function litPointVisible(x,z,at,opaque,params){",
       "function litPointVisible(x,z,at,opaque,params){\n const fhSense=Math.max(params.darkvision||0,params.devilsSight||0);\n if(fhSense>0&&Math.hypot(x-at.x,z-at.z)<=fhSense&&ForestShared.pointInSight(x,z,at,opaque,fhSense))return true;");
      once("gl_FragColor.rgb*=clamp(fhLight,0.,1.);",
       "vec4 fhMask=texture2D(uSight,uvFh);float fhSat=clamp(max(fhMask.g,fhMask.b)/max(fhMask.r,.001)*1.35,0.,1.);gl_FragColor.rgb=mix(vec3(dot(gl_FragColor.rgb,vec3(.299,.587,.114))),gl_FragColor.rgb,fhSat)*clamp(fhLight,0.,1.);");
      once("bright='rgb('+level+','+level+','+level+')';","bright=paintGradient.fhTint?'rgb('+level+',0,0)':'rgb('+level+','+level+','+level+')';");
      once(" visionCtx.globalCompositeOperation='lighten';\n",
       " visionCtx.globalCompositeOperation='lighten';\n"+
       " if(!observer&&params.darkvision>0){paintGradient.fhTint=true;paintGradient(at.x,at.z,Math.max(0,params.darkvision-CELL),params.darkvision,.62,STEPS);paintGradient.fhTint=false;}\n"+
       " if(!observer&&params.devilsSight>0)paintGradient(at.x,at.z,Math.max(0,params.devilsSight-CELL),params.devilsSight,.8,STEPS);\n");
      // Cerraduras universales: puertas, cofres, armarios y cajones según su perfil; candados que se quitan y se ponen.
      once("keyId:it.keyId||'',apartmentId:it.apartmentId||'',", "keyId:it.keyId||'',lockDC:it.lockDC,breakDC:it.breakDC,lockProfile:it.lockProfile,architectureSkin:it.architectureSkin,padlock:it.padlock,apartmentId:it.apartmentId||'',");
      once('hidden:!!initial.hidden,','locks:structuredClone(initial.locks||{}),padlocks:structuredClone(initial.padlocks||{}),hidden:!!initial.hidden,');
      once('const saveProgress=()=>{','window.FHLockables?.registerDefs(GameState,itemDefs);\nconst saveProgress=()=>{');
      once('ForestShared.loadProject(DATA);','window.FHLockables?.upgradeMap(DATA);ForestShared.loadProject(DATA);');
      // Placas de presión y botones: la placa abre su puerta mientras está pisada; el botón es una interacción «usar».
      once('window.FHLockables?.upgradeMap(DATA);','window.FHWaterRuntime=window.FHWaterBodies?.create(DATA,Number(DATA.units?.metersPerCell)||1.524)||null;window.FHMechanisms?.upgradeMap(DATA);for(const f of DATA.floors||[])for(const it of f.items||[])if(it.shop&&!it.interact)it.interact={id:\'shop_\'+it.id,verb:\'use\',label:it.shop.vendor===\'changer\'?\'Cambiar monedas\':\'Comerciar\',conditions:[],effects:[]};window.FHLockables?.upgradeMap(DATA);');
      once(" updateRoomLighting(now);\n if(fhGlowing)",
       " updateRoomLighting(now);\n"+
       " if(window.FHMechanisms){if(!frame.fhMech){frame.fhMech=window.FHMechanisms.createRuntime({\n"+
       "  items:()=>DATA.floors[currentFloor]?.items||[],\n"+
       "  bodies:()=>[{x:user.x/CELL,y:user.z/CELL},...Object.values(GameState.dnd?.actors||{}).filter(a=>a&&!(a.hp<=0)&&a.mapParticipant?.position?.floor===currentFloor).map(a=>({x:a.mapParticipant.position.x/CELL,y:a.mapParticipant.position.z/CELL}))],\n"+
       "  setDoor:(id,open)=>{const d=doorList[currentFloor].find(d=>d.id===id);if(!d||d.open===open)return;if(!open&&doorCloseOccupied(d))return;d.locked=false;d.open=open;d.target=doorTarget(d);visibilityDirty=true;roomLightsDirty=true;rememberDoor(d);window.FHLiveText?.playSfxAt({id:open?'door_open':'door_close',x:d.cx,z:d.cz,y:floorElev[d.f]+1.1,floor:d.f});},\n"+
       "  setFlag:(id,v)=>{if(!!GameState.flags[id]===v)return;GameState.flags[id]=v;GameEvents.emit('flag:changed',{id,value:v,item:null});}});\n"+
       "  window.FHMechanisms.attach(frame.fhMech);GameEvents.on('door:toggle',({item})=>{if(item&&window.FHMechanisms.kindOf(item)==='button')window.FHMechanisms.press(item.id);});}\n"+
       " frame.fhMech.tick(now);}\n"+
       " if(window.FHWaterRuntime?.any&&!frame.fhWater){frame.fhWater=[];const W=window.FHWaterBodies,cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d'),img=g.createImageData(256,256);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const a=x/256*Math.PI*2,b=y/256*Math.PI*2,v=.5+.18*Math.sin(a*3+Math.sin(b*2)*1.6)+.14*Math.sin(b*5+a*2)+.08*Math.sin((a+b)*7),c=Math.max(0,Math.min(1,v)),i=(y*256+x)*4,hi=c>.78?(c-.78)*3.2:0;img.data[i]=Math.min(255,(150+c*70+hi*90));img.data[i+1]=Math.min(255,(170+c*60+hi*80));img.data[i+2]=Math.min(255,(185+c*55+hi*70));img.data[i+3]=255;}g.putImageData(img,0,0);\n"+
       "  for(let f=0;f<DATA.floors.length;f++)for(const b of window.FHWaterRuntime.bodies(f)){if(!stories[f])continue;const k=W.KINDS[b.kind],tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;const wm=b.w*CELL,dm=b.h*CELL;tex.repeat.set(Math.max(1,wm/3),Math.max(1,dm/3));\n"+
       "   const mat=new THREE.MeshLambertMaterial({map:tex,color:new THREE.Color(k.color[0]*1.6,k.color[1]*1.6,k.color[2]*1.6),transparent:true,opacity:.9,depthWrite:false});const mesh=new THREE.Mesh(new THREE.PlaneGeometry(wm,dm),mat);mesh.rotation.x=-Math.PI/2;\n"+
       "   const cx=(b.x+b.w/2)*CELL,cz=(b.y+b.h/2)*CELL;mesh.position.set(cx,(typeof fhGroundRise==='function'?fhGroundRise(f,cx,cz):0)+.05,cz);mesh.renderOrder=1;mesh.userData.fhWater=b.id;stories[f].add(mesh);frame.fhWater.push({mesh,tex,flow:b.flow,speed:b.kind==='river'?Math.max(.15,b.flowFtPerRound/30):.02});if(!frame.fhFoamTex){const fc=document.createElement('canvas');fc.width=8;fc.height=64;const fg=fc.getContext('2d'),gr=fg.createLinearGradient(0,0,0,64);gr.addColorStop(0,'rgba(235,245,245,.85)');gr.addColorStop(.35,'rgba(220,235,238,.35)');gr.addColorStop(1,'rgba(220,235,238,0)');fg.fillStyle=gr;fg.fillRect(0,0,8,64);frame.fhFoamTex=new THREE.CanvasTexture(fc);}const fw=Math.min(.7,Math.min(wm,dm)/4),y=mesh.position.y+.01;for(const [ex,ez,len,rot] of [[cx,cz-dm/2+fw/2,wm,0],[cx,cz+dm/2-fw/2,wm,Math.PI],[cx-wm/2+fw/2,cz,dm,Math.PI/2],[cx+wm/2-fw/2,cz,dm,-Math.PI/2]]){const fm=new THREE.MeshLambertMaterial({map:frame.fhFoamTex,transparent:true,depthWrite:false,opacity:.8});const foam=new THREE.Mesh(new THREE.PlaneGeometry(len,fw),fm);foam.rotation.set(-Math.PI/2,0,rot);foam.position.set(ex,y,ez);foam.renderOrder=2;stories[f].add(foam);frame.fhWater.push({foam,phase:ex*.7+ez*.3});}}}\n"+
       " if(frame.fhWater){const t=now*.001;for(const w of frame.fhWater){if(w.foam){w.foam.material.opacity=.55+.3*Math.sin(t*1.3+w.phase);continue;}w.tex.offset.set(-w.flow.x*w.speed*t+Math.sin(t*.4)*.03,-w.flow.y*w.speed*t+Math.cos(t*.33)*.03);}}\n"+
       " if(!window.FHDndLifeWorld){const fhLifeSolid=(f,x,z,doors)=>ForestShared.solidAt(x,z,{width:MAX_X,height:MAX_Z,radius:PLAYER_RADIUS,walls:blockers[f],wallThickness:WALL_THICK,doors,doorPad:.038,forestFloor:f,objects:furnitureColliders[f],objectMode:'box',surfaceAllowed:f>0&&SLABS[f].enabled?(xx,zz)=>onStructuralSlab(xx,zz,f):null});const fhLifeOpened=new Map();let fhLifePlanDoors=null;window.FHDndLifeWorld={walkable:(f,x,z)=>{if(f!==currentFloor||!DATA.floors[f])return false;const now=performance.now();if(!fhLifePlanDoors||fhLifePlanDoors.f!==f||now-fhLifePlanDoors.at>500)fhLifePlanDoors={f,at:now,doors:(doorList[f]||[]).map(d=>d.locked||d.open?d:{...d,open:true,passable:true})};return !fhLifeSolid(f,x,z,fhLifePlanDoors.doors)&&!window.FHWaterRuntime?.deepAt?.(f,x,z);},passable:(f,x,z)=>f===currentFloor&&fhNpcCanWalk(f,x,z,false),ceiling:(f,x,z)=>{let room=null;try{room=roomAt(f,x,z);}catch(e){}return DATA.environment&&(!room||room.courtyard===true)?null:DATA.floors[f]?.ceilingHeightFt||10;},openDoorNear:(f,x,z,keep=false)=>{const d=(doorList[f]||[]).filter(d=>!d.open&&!d.locked&&ForestShared.distanceToSegment(x,z,d.block)<=PLAYER_RADIUS+.6).sort((a,b)=>ForestShared.distanceToSegment(x,z,a.block)-ForestShared.distanceToSegment(x,z,b.block))[0];if(!d)return false;d.open=true;d.target=doorTarget(d);visibilityDirty=true;roomLightsDirty=true;rememberDoor(d);if(!keep)fhLifeOpened.set(d,performance.now());window.FHLiveText?.playSfxAt?.({id:'door_open',x:d.cx,z:d.cz,y:floorElev[d.f]+1.1,floor:d.f});return true;},closeDoors:(now,bodies)=>{for(const [d,t] of fhLifeOpened){if(now-t<2500)continue;if(!d.open){fhLifeOpened.delete(d);continue;}if(doorCloseOccupied(d)||bodies.some(b=>b.floor===d.f&&ForestShared.distanceToSegment(b.x,b.z,d.block)<1.4))continue;d.open=false;d.target=doorTarget(d);visibilityDirty=true;roomLightsDirty=true;rememberDoor(d);fhLifeOpened.delete(d);}},places:()=>(DATA.floors[currentFloor]?.items||[]).filter(i=>i.lifePlace&&i.lifePlace.kind).map(i=>({...i.lifePlace,id:i.id,label:i.label||i.name||'',x:(Number(i.x)+(/^(grass|dirt|room|cobblestone|outside|gravel|courtyard|hall|building)$/.test(i.type)?(Number(i.w)||0)/2:0))*CELL,z:(Number(i.y)+(/^(grass|dirt|room|cobblestone|outside|gravel|courtyard|hall|building)$/.test(i.type)?(Number(i.h)||0)/2:0))*CELL,floor:currentFloor})),population:()=>Array.isArray(DATA.dndPopulation)?DATA.dndPopulation.map(r=>r?.pos?{...r,pos:{x:r.pos.x*CELL,z:r.pos.y*CELL}}:r):[],story:()=>DATA.dndStory&&Array.isArray(DATA.dndStory.spots)?{...DATA.dndStory,spots:DATA.dndStory.spots.map(p=>({x:p.x*CELL,z:p.y*CELL})),hub:DATA.dndStory.hub?{x:DATA.dndStory.hub.x*CELL,z:DATA.dndStory.hub.y*CELL}:null}:null,npcSpots:()=>window.FHDndNpc?window.FHDndNpc.spots(DATA.floors[currentFloor]?.items||[],currentFloor,CELL):[]};}\n"+
       " if(window.FHDndCombatSession?.lifeTick&&(!frame.fhLifeAt||now-frame.fhLifeAt>200)){frame.fhLifeAt=now;try{window.FHDndCombatSession.lifeTick(now);}catch(e){console.warn('[DnD vida]',e);}try{window.FHDndCombatSession.refreshVisibility?.();}catch{}}if(window.FHDndCombatSession?.waterTick)try{window.FHDndCombatSession.waterTick(now);}catch{}\n"+
       " window.FHDndCombatSession?.tableTick?.();\n"+
       " if(window.FHDndScenery&&window.FHDndCombatSession?.scene)try{(frame.fhScenery||(frame.fhScenery=window.FHDndScenery.create())).tick({THREE,story:stories[currentFloor],floor:currentFloor,hero,shadow,user,now,scene:window.FHDndCombatSession.scene()});}catch(e){if(!frame.fhSceneryErr){frame.fhSceneryErr=1;console.warn('[DnD escena]',e);}}\n"+
       " if(window.FHDndCombatSession?.vigiaTick&&(!frame.fhVigiaAt||now-frame.fhVigiaAt>500)){frame.fhVigiaAt=now;try{window.FHDndCombatSession.vigiaTick(Date.now());}catch(e){if(!frame.fhVigiaErr){frame.fhVigiaErr=1;console.warn('[DnD Vigía]',e);}}}\n"+
       " if(window.FHVfx&&!frame.fhVfx&&typeof scene!=='undefined'){const fl=document.createElement('div');fl.style.cssText='position:fixed;inset:0;background:#dfe8ff;opacity:0;pointer-events:none;z-index:50;transition:opacity .5s';document.body.append(fl);frame.fhVfx=window.FHVfx.attach({THREE,scene,worldY:(f,x,z)=>(stories[f]?.position?.y||0)+(typeof fhGroundRise==='function'?fhGroundRise(f,x,z):0),flash:k=>{fl.style.transition='none';fl.style.opacity=String(k);requestAnimationFrame(()=>{fl.style.transition='opacity .5s';fl.style.opacity='0';});}});window.FHVfxRuntime=frame.fhVfx;frame.fhVfx.setWeather(DATA.weather||'clear',DATA.weatherIntensity??.6);}\n"+
       " if(frame.fhVfx){const V=frame.fhVfx,S=window.FHDndCombatSession;if(S?.vfxSnapshot&&(!frame.fhVfxAt||now-frame.fhVfxAt>90)){frame.fhVfxAt=now;let snap=null;try{snap=S.vfxSnapshot();}catch{}if(snap){const here=p=>!p||p.floor===undefined||p.floor===currentFloor;window.FHDndActorsRuntime?.react(frame.fhVfxPrev,snap);V.play(window.FHVfx.diff(frame.fhVfxPrev,snap).filter(e=>here(e.pos||e.from)));V.setAuras(window.FHVfx.aurasFor(snap).filter(a=>here(a.pos)));if(snap.weather&&(snap.weather.kind!==V.weather.kind||snap.weather.intensity!==V.weather.intensity))V.setWeather(snap.weather.kind,snap.weather.intensity);}frame.fhVfxPrev=snap;}\n"+
       "  const wr=window.FHWaterRuntime,me={floor:currentFloor,x:user.x,z:user.z},wi=wr?.at?.(currentFloor,user.x,user.z),wet=!!wi;if(wet&&!frame.fhVfxWet)V.splash(me,!!wi.deep);if(wet){const mv=frame.fhVfxLast?Math.hypot(user.x-frame.fhVfxLast.x,user.z-frame.fhVfxLast.z):0;if(mv>.45){V.wake(me);frame.fhVfxLast={x:user.x,z:user.z};}else if(!frame.fhVfxLast)frame.fhVfxLast={x:user.x,z:user.z};}else frame.fhVfxLast=null;frame.fhVfxWet=wet;\n"+
       "  try{V.tick(now,me);}catch(e){if(!frame.fhVfxErr){frame.fhVfxErr=1;console.warn('[VFX]',e);}}}\n"+
       " if(fhGlowing)");
      once("hero.position.set(user.x,visualBase+travelRise+fhBarrierLift,user.z);",
       "const fhWaterSink=(stairTravel||passenger)?0:(window.FHWaterRuntime?.sinkM?.(currentFloor,user.x,user.z,HERO_H*HERO_VISUAL_SCALE)||0)-(window.FHDndCombatSession?.scene?.()?.lift||0);hero.position.set(user.x,visualBase+travelRise+fhBarrierLift-fhWaterSink,user.z);"+
       "if(fhWaterSink>0||hero.userData.fhWaterClip){if(!hero.userData.fhWaterClip){renderer.localClippingEnabled=true;hero.userData.fhWaterClip=new THREE.Plane(new THREE.Vector3(0,1,0),1000);hero.material.clippingPlanes=[hero.userData.fhWaterClip];hero.material.needsUpdate=true;}"+
       "hero.userData.fhWaterClip.constant=fhWaterSink>0?-(visualBase+travelRise+fhBarrierLift+.05):1000;}");
      once("'carpet','wood_floor','parking_decal','drain_access','opening','spawn','npc_portal'].includes(it.type)&&!it.roadControl",
       "'carpet','wood_floor','parking_decal','drain_access','opening','spawn','npc_portal','water'].includes(it.type)&&!it.roadControl");
      once("if(!hasLieArtwork)hero.position.y=visualBase+travelRise+(mode==='walk'?Math.abs(Math.sin(walkDistance*12))*.018:0);",
       "if(window.FHDndActorsRuntime&&window.FHDndCombatSession?.scene)try{const S=window.FHDndCombatSession.scene(),k=playerPoseFacing*Math.PI/180,sit=doingSit&&playerPose.state.phase!=='exiting',lie=mode==='lie',at=sit?ForestShared.spritePosturePlacement('sit',playerPoseFacing,'sit_front',undefined,{frontCm:playerPoseAnchor?.sitFrontCm}):null;window.FHDndActorsRuntime.frame({now,fight:S?.fight===true,look:S?.look||null,hero:{x:user.x+(at?at.dx*.5:0),y:visualBase+travelRise+fhBarrierLift-fhWaterSink,z:user.z+(at?at.dz*.5:0),floor:currentFloor,visible:hero.visible,faded:frame.fhFaded===true,sit,lie,yaw:sit||lie?-k:yaw+Math.PI,down:S?.down===true&&!stairTravel&&!passenger&&!lie&&!sit,form:!!S?.form,inside:S?.inside===true,sprite:hero,parent:scene}});}catch(e){if(!frame.fhActorsErr){frame.fhActorsErr=1;console.warn('[Lumen personajes]',e);}}\n"+
       "if(!hasLieArtwork)hero.position.y=visualBase+travelRise+(mode==='walk'?Math.abs(Math.sin(walkDistance*12))*.018:0)-fhWaterSink;if(fhWaterSink>0)shadow.visible=false;const fhDown=hero.userData.fhDown=!stairTravel&&!passenger&&mode!=='lie'&&!doingSit&&window.FHDndCombatSession?.scene?.()?.down===true;if(fhDown){const y=hero.rotation.y,h=HERO_H*HERO_VISUAL_SCALE/2;hero.position.x+=Math.cos(y)*h;hero.position.z-=Math.sin(y)*h;hero.position.y+=.24;}");
      once("hero.rotation.set(0,Math.atan2(cam.position.x-user.x,cam.position.z-user.z),0);","hero.rotation.set(0,Math.atan2(cam.position.x-user.x,cam.position.z-user.z),hero.userData.fhDown?1.5:0);");
      once('function toggleDoor(){',
       "let fhLockSkip=null;\nfunction fhLockCtx(extra={}){return {state:GameState,defs:itemDefs,session:window.FHDndCombatSession||null,notice,save:saveProgress,renderInventory,"+
       "animate:(id,open)=>window.FHLockables?.animate(id,open),...extra};}\nfunction toggleDoor(){");
      once("function useFurniture(item,selectedSeat=null){",
       "function useFurniture(item,selectedSeat=null){\n if(item?.shop&&window.FHDndCombatSession?.openShop?.(item.shop,item.label||item.name))return;\n if(window.FHLockables?.handles?.(item)&&window.FHDndCombatSession?.canInteract?.()===false){notice(window.FHDndCombatSession.cannotActText?.()||'',2200);return;}\n const fhLock=window.FHLockables?.useFurniture(item,fhLockCtx({contents:it=>{if(!(it.interact?.effects||[]).length)return;"+
       "const r=performInteraction(it,GameState,GameEvents,Date.now()/1000,itemDefs);if(r.ok){renderInventory();saveProgress();if(r.messages?.length)notice(r.messages.join(' '),2600);}}}));if(fhLock)return fhLock;");
      once(" if(d.locked){const result=ForestShared.unlockDoor(d,GameState,itemDefs);",
       " if(window.FHDndCombatSession?.canInteract?.()===false){notice(window.FHDndCombatSession.cannotActText?.()||'',2200);return;}\n"+
       " if(fhLockSkip!==d.id&&window.FHLockables?.door(d,fhLockCtx({continueDoor:()=>{fhLockSkip=d.id;try{toggleDoor();}finally{fhLockSkip=null;}}})))return;\n"+
       " if(d.locked){const result=ForestShared.unlockDoor(d,GameState,itemDefs);");
      once("ForestShared.unlockDoor(d,GameState,itemDefs);\n  if(!result.ok){",
       "ForestShared.unlockDoor(d,GameState,itemDefs);\n  if(!result.ok){if(window.FHLockables?.lockedDoor(d,fhLockCtx({unlockDoor:out=>{if(!d.locked)return;d.locked=false;d.open=true;d.target=doorTarget(d);"+
       "visibilityDirty=true;roomLightsDirty=true;rememberDoor(d);fhDndClock?.action();}})))return;");
      // D&D: 30 ft = 100 % de la velocidad continua; terreno difícil, trepar, nadar y arrastrarse la reducen.
      once('const speed=2.45;','const speed=2.45*Math.max(0,window.FHDndCombatSession?.explorationScale?.({floor:currentFloor,x:user.x,z:user.z})??1);');
      // Al colocar un conjuro lejos, la cámara mira allí y no al personaje.
      once(' camPosition.lerp(desired,Math.min(1,dt*7.5));',' {const p=window.FHDndCombatSession?.gaze?.();if(p&&p.floor===currentFloor){const gx=p.x-user.x,gz=p.z-user.z,gd=Math.hypot(gx,gz),k=gd>1?1-1/gd:0;for(const v of [target,desired]){v.x+=gx*k;v.z+=gz*k;}}}\n camPosition.lerp(desired,Math.min(1,dt*7.5));');
      // Una pared que tapa al personaje se aparta aunque no esté pegada a él.
      once('<Math.max(2.45,CELL*1.75);const isSlab','<Math.max(9,CELL*6);const isSlab');
      // También se apartan los muros que tapan el suelo entre la cámara y la heroína: ahí puede haber alguien.
      once('for(const [offset,height] of [[0,.42],','for(const [offset,height,ahead=0] of [[0,.1,1.5],[0,.1,3.2],[-2.4,.1,2],[2.4,.1,2],[-4.2,.1,.6],[4.2,.1,.6],[0,.1,4.8],[-2.4,.1,4.2],[2.4,.1,4.2],[-4.6,.1,3.4],[4.6,.1,3.4],[0,.42],');
      once('Vector3(user.x+cameraRight.x*offset,','Vector3(user.x+cameraRight.x*offset+Math.sin(yaw)*ahead,');
      once(',user.z+cameraRight.z*offset);',',user.z+cameraRight.z*offset+Math.cos(yaw)*ahead);');
      // Al apartar un muro se va también su remate; el zócalo queda para saber que ahí hay pared.
      once('trackSegmentSight(f,top,a,b);registerCutaway(f,top);','trackSegmentSight(f,top,a,b);registerCutaway(f,top);mesh.userData.fhCutWith=[top];');
      once('if(nearHero||isSlab)nextCut.add(obj)','if(nearHero||isSlab){nextCut.add(obj);for(const c of obj.userData.fhCutWith||[])nextCut.add(c)}');
      // Caminar hasta un punto tocado o hasta el enemigo: la ruta manda solo si el control está libre.
      once(' const input=Math.hypot(ax,az),rx=Math.cos(yaw)',' const fhManual=Math.hypot(ax,az)>.08,fhGo=window.FHDndCombatSession?.steer?.(user,fhManual)||null;const input=fhGo?1:Math.hypot(ax,az),rx=Math.cos(yaw)');
      once(' const easing=1-Math.exp(-dt*(input>.08?10:16));',' if(fhGo){tx=fhGo.x*speed;tz=fhGo.z*speed;}const easing=1-Math.exp(-dt*(fhGo?22:input>.08?10:16));');
      // Empujar contra el marco de una puerta abierta acomoda a la heroína hacia el centro del paso.
      once('m=walk(user.vx*dt,user.vz*dt);',"m=(()=>{const a=walk(user.vx*dt,user.vz*dt);if(input<=.3||a>Math.hypot(user.vx,user.vz)*dt*.4)return a;const near=d=>Math.hypot(d.cx-user.x,d.cz-user.z),d=(doorList[currentFloor]||[]).filter(d=>d.passable&&d.block&&near(d)<1.8).sort((p,q)=>near(p)-near(q))[0];if(!d||(d.cx-user.x)*user.vx+(d.cz-user.z)*user.vz<0)return a;const bx=d.block.x2-d.block.x1,bz=d.block.z2-d.block.z1,len=Math.hypot(bx,bz)||1,side=((d.cx-user.x)*bx+(d.cz-user.z)*bz)/len;if(Math.abs(side)<.02)return a;const s=Math.sign(side)*Math.min(Math.abs(side),speed*dt*.7);return a+walk(bx/len*s,bz/len*s);})();");
      once('function canWalk(x,z){','function canWalk(x,z){if(window.FHDndCombatSession?.occupied?.(currentFloor,x,z))return false;');
      once('function walk(dx,dz,fhDrainCurrent=false){if(window.FHLiveText?.isDialogOpen()||window.FHPlayerMenu?.isOpen())return 0;',
       "function walk(dx,dz,fhDrainCurrent=false,fhDirected=false){if(window.FHLiveText?.isDialogOpen()||!fhDirected&&window.FHPlayerMenu?.isOpen())return 0;const fhWalkStart={floor:currentFloor,x:user.x,z:user.z};if(!fhDrainCurrent&&window.FHDndCombatSession?.canMove?.()===false)return 0;");
      once(' for(let i=0;i<n;i++){const x=user.x+dx/n,z=user.z+dz/n;if(canWalk(x,z)){user.x=x;user.z=z;moved+=Math.hypot(dx,dz)/n}\n else if(canWalk(x,user.z)){user.x=x;moved+=Math.abs(dx)/n}\n else if(canWalk(user.x,z)){user.z=z;moved+=Math.abs(dz)/n}}',
       " for(let i=0;i<n;i++){const from={floor:currentFloor,x:user.x,z:user.z},to={floor:currentFloor,x:user.x+dx/n,z:user.z+dz/n};\n"+
       " const q=!fhDrainCurrent?(window.FHDndCombatSession?.walkFraction?.(from,to)??1):1;if(q<=0)break;const x=user.x+dx*q/n,z=user.z+dz*q/n;\n"+
       " if(canWalk(x,z)){user.x=x;user.z=z;}else if(canWalk(x,user.z)){user.x=x;}else if(canWalk(user.x,z)){user.z=z;}\n"+
       " moved+=Math.hypot(user.x-from.x,user.z-from.z);if(!fhDrainCurrent)window.FHDndCombatSession?.walkStep?.(from,{floor:currentFloor,x:user.x,z:user.z});}");
      once(' return moved;\n}', ' if(!fhDrainCurrent){if(moved>0)window.FHDndCombatSession?.walkFinish?.(fhWalkStart,{floor:currentFloor,x:user.x,z:user.z});fhDndClock?.move(moved);}\n return moved;\n}');
      once("GameEvents.on('interaction:used',({item,verb})=>{\n saveProgress();",
       "GameEvents.on('interaction:used',({item,verb})=>{\n fhDndClock?.action();\n saveProgress();");
      // Cámara libre: arrastrar con el dedo o el ratón gira tanto como se mueve (Legacy conserva sus giros de 90°).
      once("const p=cameraTouches.get(e.pointerId);if(!p)return;p.x=e.clientX;p.y=e.clientY;",
        "const p=cameraTouches.get(e.pointerId);if(!p)return;const fhDrag=e.clientX-p.x;p.x=e.clientX;p.y=e.clientY;if(window.FHDndCombatSession&&cameraTouches.size===1&&(p.fhDrag||Math.abs(e.clientX-p.startX)>12)){p.fhDrag=true;const a=-fhDrag*.0062,x=flashDir.x,z=flashDir.z;yawGoal+=a;flashDir={x:x*Math.cos(a)-z*Math.sin(a),z:x*Math.sin(a)+z*Math.cos(a)};visibilityDirty=true;}");
      once("&&cameraTouches.size===1&&!wasPinching&&Math.abs(e.clientX-p.startX)>48)","&&!p.fhDrag&&cameraTouches.size===1&&!wasPinching&&Math.abs(e.clientX-p.startX)>48)");
      once('d.open=!d.open;d.target=doorTarget(d);visibilityDirty=true;roomLightsDirty=true;rememberDoor(d);',
       'd.open=!d.open;d.target=doorTarget(d);visibilityDirty=true;roomLightsDirty=true;fhDndClock?.action();rememberDoor(d);');
      once('if(stairTravel){const travel=stairTravel;travel.t=Math.min(1,travel.t+dt/Math.max(.35,travel.duration));',
       'if(stairTravel){const travel=stairTravel,fhDndPreviousStairT=travel.t;travel.t=Math.min(1,travel.t+dt/Math.max(.35,travel.duration));');
      once('const step=Math.hypot(user.x-px,user.z-pz);user.walking=',
       'const step=Math.hypot(user.x-px,user.z-pz);fhDndClock?.move(Math.hypot(step,(travel.vertical-travel.startHeight)*(travel.t-fhDndPreviousStairT)));user.walking=');
    }
    const headEnd = doc.indexOf('</head>');
    if (headEnd < 0) throw Error('SAVE_ENGINE_HEAD_MISSING');
    // Los demás archivos del motor también se piden otra vez si la red los corta: sin uno de ellos no abre el mapa.
    const head = (doc.slice(0, headEnd) + sheetStyle + scripts + adapters).replace(/<script(?![^>]*\bonerror=)(?![^>]*\btype="module")(?=[^>]*\ssrc=")/g, '<script onerror="fhRetryScript(this)"');
    const first = head.search(/<script\b/);
    return head.slice(0, first) + retry + head.slice(first) + doc.slice(headEnd);
  }
  return Object.freeze({ patch, BUILD, retryScript });
});
