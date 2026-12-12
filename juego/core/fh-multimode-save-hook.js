/* Instalación verificable en el documento que ejecuta el motor (no en un espejo). */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHMultimodeSaveHook = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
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
    doc=doc.replace(/(fh-lights\.js\?v=)[^"']+/g,'$120261207-spell-lights');
    const scripts = ['core/fh-session-coordinator.js','core/fh-multimode-save-identity.js','core/fh-multimode-persistence.js','core/fh-combat-target-port.js','core/fh-spatial-area.js','rules/dnd/fh-dnd-damage-ui.js','rules/dnd/fh-dnd-rules.js','rules/dnd/fh-dnd-content-2014.js','rules/dnd/fh-dnd-extra-spell-data.js','rules/dnd/fh-dnd-spell-scaling-data.js','rules/dnd/fh-dnd-spell-profile.js','rules/dnd/fh-dnd-extra-spell-strings.js','rules/dnd/fh-dnd-supplements.js','rules/dnd/fh-dnd-supplement-strings.js','rules/dnd/fh-dnd-backgrounds.js','rules/dnd/fh-dnd-background-strings.js','rules/dnd/fh-dnd-starting-equipment.js','rules/dnd/fh-dnd-starting-equipment-strings.js','rules/dnd/fh-dnd-feats.js','rules/dnd/fh-dnd-feat-strings.js','rules/dnd/fh-dnd-capacities.js','rules/dnd/fh-dnd-origin-culture.js','rules/dnd/fh-dnd-races.js','rules/dnd/fh-dnd-ability-methods.js','rules/dnd/fh-dnd-race-strings.js','rules/dnd/fh-dnd-rules-strings.js','rules/dnd/fh-dnd-arms.js','rules/dnd/fh-dnd-weapon-spells.js','rules/dnd/fh-dnd-sheet.js','rules/dnd/fh-dnd-content-strings.js','rules/dnd/fh-dnd-subclasses.js','rules/dnd/fh-dnd-subclass-strings.js','rules/dnd/fh-dnd-progression.js','rules/dnd/fh-dnd-creator-model.js','rules/dnd/fh-dnd-creature-trait-data.js','rules/dnd/fh-dnd-spell-effects.js','rules/dnd/fh-dnd-creature-traits.js','rules/dnd/fh-dnd-creature-trait-strings.js','rules/dnd/fh-dnd-combat.js','rules/dnd/fh-dnd-spell-strings.js','rules/dnd/fh-dnd-spell-spatial.js','rules/dnd/fh-dnd-spell-zones.js','rules/dnd/fh-dnd-spell-picker.js','rules/dnd/fh-dnd-spell-weapons.js','rules/dnd/fh-dnd-spell-orbs.js','rules/dnd/fh-dnd-spell-actions.js','rules/dnd/fh-dnd-bestiary.js','rules/dnd/fh-dnd-bestiary-strings.js','rules/dnd/fh-dnd-bestiary-action-strings.js','rules/dnd/fh-dnd-creature-spell-reference.js','assets/fh-dnd-creature-trait-ui.js','assets/fh-dnd-bestiary-ui.js','assets/fh-dnd-encounter-ui.js','rules/dnd/fh-dnd-map-modules.js','rules/dnd/fh-dnd-save-adapter.js','assets/fh-dnd-character-strings.js','rules/dnd/fh-dnd-strings.js','rules/dnd/fh-dnd-clock.js','rules/dnd/fh-dnd-combat-overhead-strings.js','rules/dnd/fh-dnd-combat-overhead.js','rules/dnd/fh-dnd-roll-strings.js','vendor/cannon-es-0.20.0.js','rules/dnd/fh-dnd-d20-renderer.js','rules/dnd/fh-dnd-dice-physics.js','rules/dnd/fh-dnd-roll-ui.js','rules/dnd/fh-dnd-target-strings.js','rules/dnd/fh-dnd-target-feedback.js','rules/dnd/fh-dnd-focus.js','rules/dnd/fh-dnd-ciphers.js','rules/dnd/fh-dnd-scene-feats.js','rules/dnd/fh-dnd-expedition-feats.js','rules/dnd/fh-dnd-keen-mind.js','rules/dnd/fh-dnd-fey-step.js','rules/dnd/fh-dnd-grapple.js','rules/dnd/fh-dnd-participants.js','rules/dnd/fh-dnd-party-feats.js','rules/dnd/fh-dnd-ancestry-combat.js','rules/dnd/fh-dnd-movement-feats.js','rules/dnd/fh-dnd-engine.js']
      .map(file => '<script src="' + new URL('./juego/' + file + '?v=' + (/fh-dnd-(?:engine|save-adapter|spell-actions|spell-scaling-data|spell-strings)\.js$/.test(file)?'20261208-control-spells':/fh-(?:session-coordinator|dnd-(?:weapon-spells|arms|sheet|combat|bestiary|participants|spell-effects|spell-actions|spell-scaling-data|spell-strings|encounter-ui|engine|save-adapter))\.js$/.test(file)?'20261208-weapon-spells':/fh-dnd-(?:engine|combat|bestiary|sheet|save-adapter|spell-effects|spell-scaling-data|spell-profile|spell-weapons|spell-orbs|spell-actions|spell-strings|spell-spatial|spell-picker|spell-zones|encounter-ui)\.js$/.test(file)?'20261207-multi-area':/fh-dnd-(?:spell-profile|spell-scaling-data|spell-actions|spell-strings|spell-spatial|spell-zones|encounter-ui)\.js$/.test(file)?'20261206-standard-spells':/fh-spatial-area\.js$/.test(file)?'20261206-spatial-crossings':/fh-dnd-(?:spell-zones|extra-spell-data|spell-actions|spell-strings|spell-spatial|engine|combat|save-adapter|encounter-ui)\.js$/.test(file)?'20261206-persistent-zones':/fh-dnd-(?:engine|combat|bestiary|participants|spell-actions|capacities|save-adapter|movement-feats|encounter-ui|spell-spatial|spell-picker|spell-strings)\.js$/.test(file)?'20261206-spell-spatial':/fh-dnd-(?:progression|guided-creator)\.js$/.test(file)?'20261205-initial-fighting-style':/fh-dnd-(?:expedition-feats|creator-model|feats)\.js$/.test(file)?'20261205-dnd-feat-prereqs':/fh-dnd-(?:save-adapter|spell-actions)\.js$/.test(file)?'20261205-dnd-pact-reopen':/fh-(?:session-coordinator|dnd-(?:engine|bestiary|combat|arms|sheet|save-adapter|spell-actions|progression|feats|feat-strings|encounter-ui|movement-feats|capacities|expedition-feats|participants|party-feats|guided-creator))\.js$/.test(file)?'20261204-dnd-feats-complete':/fh-dnd-(?:engine|participants|bestiary|combat|spell-actions|progression|guided-creator|encounter-ui)\.js$/.test(file)?'20261204-dnd-mounted-metamagic':/fh-dnd-(?:feats|feat-strings|bestiary|spell-actions|engine)\.js$/.test(file)?'20261204-dnd-hadar':/fh-(?:session-coordinator|dnd-(?:encounter-ui|guided-creator|bestiary|combat|engine|feats|party-feats|progression|sheet|spell-actions|capacities|movement-feats|arms))\.js$/.test(file)?'20261204-dnd-slow-casting':/fh-(?:dnd-(?:engine|combat|bestiary|sheet|participants|arms|movement-feats|progression)|session-coordinator)\.js$/.test(file)?'20261204-dnd-martial-styles':/fh-dnd-(?:engine|combat|bestiary|sheet|participants|spell-actions|feat-strings|save-adapter|movement-feats)\.js$/.test(file)?'20261204-dnd-athlete-skulker':/fh-dnd-(?:engine|encounter-ui|spell-actions|combat|capacities|movement-feats|save-adapter|feat-strings)\.js$/.test(file)?'20261204-dnd-wood-ritual':/fh-dnd-(?:engine|encounter-ui|spell-actions|feat-strings|combat|bestiary|capacities|save-adapter|fey-step|participants|expedition-feats)\.js$/.test(file)?'20261204-dnd-touched':/fh-dnd-(?:engine|encounter-ui|spell-actions|feat-strings)\.js$/.test(file)?'20261204-dnd-initiate-magic':/fh-dnd-(?:arms|engine|bestiary|encounter-ui|spell-actions|feat-strings)\.js$/.test(file)?'20261204-dnd-arcane-reactions':/fh-(?:session-coordinator|dnd-(?:engine|combat|bestiary|participants|expedition-feats|grapple|save-adapter|capacities|spell-actions|scene-feats|encounter-ui|feat-strings))\.js$/.test(file)?'20261204-dnd-fortune-feats':/fh-(?:session-coordinator|dnd-(?:movement-feats|engine|combat|bestiary|participants|feat-strings))\.js$/.test(file)?'20261204-dnd-motion-feats':/fh-dnd-(?:engine|ancestry-combat|capacities|combat|bestiary|participants|expedition-feats|spell-actions|save-adapter|encounter-ui|feat-strings)\.js$/.test(file)?'20261204-dnd-light-veil':/fh-(?:session-coordinator|dnd-(?:engine|ancestry-combat|capacities|combat|bestiary|participants|expedition-feats|feat-strings))\.js$/.test(file)?'20261204-dnd-ancestry-feats':/fh-(?:session-coordinator|dnd-(?:arms|engine|sheet|combat|bestiary|spell-actions|save-adapter|feat-strings))\.js$/.test(file)?'20261204-dnd-arms-feats':/fh-dnd-(?:engine|combat|spell-actions|encounter-ui|expedition-feats|feat-strings|capacities)\.js$/.test(file)?'20261204-dnd-expedition-feats':/fh-dnd-(?:engine|combat|participants|bestiary|feat-strings|feats|spell-actions)\.js$/.test(file)?'20261204-dnd-shove-feats':/fh-(?:dnd-(?:engine|combat|sheet|fey-step|feat-strings|spell-actions|encounter-ui)|session-coordinator)\.js$/.test(file)?'20261204-dnd-ranged-feats':/fh-dnd-(?:engine|combat|bestiary|participants|feat-strings|save-adapter|spell-actions)\.js$/.test(file)?'20261204-dnd-healer-alert':/fh-dnd-(?:engine|combat|bestiary|participants|sheet|feat-strings)\.js$/.test(file)?'20261204-dnd-element-poison':/fh-dnd-(?:engine|party-feats)\.js$/.test(file)?'20261204-dnd-temp-hp-choice':/fh-dnd-(?:engine|combat|party-feats|feat-strings|save-adapter)\.js$/.test(file)?'20261204-dnd-party-feats':/fh-(?:dnd-(?:engine|bestiary|feat-strings|combat|spell-actions|encounter-ui)|session-coordinator)\.js$/.test(file)?'20261204-dnd-critical-feats':/fh-dnd-(?:engine|bestiary|feat-strings)\.js$/.test(file)?'20261204-dnd-sentinel-polearm':/fh-dnd-(?:engine|participants|bestiary)\.js$/.test(file)?'20261204-dnd-map-reactions':/fh-dnd-(?:engine|participants|feat-strings)\.js$/.test(file)?'20261204-dnd-impact-feats':/fh-(?:dnd-(?:engine|combat|bestiary|spell-actions|encounter-ui|feat-strings)|session-coordinator)\.js$/.test(file)?'20261204-dnd-damage-feats':/fh-dnd-(?:engine|sheet|combat|bestiary|participants|creator-model|progression|fey-step)\.js$/.test(file)?'20261204-dnd-map-grapples':/fh-dnd-(?:engine|sheet|combat|bestiary|grapple|feats)\.js$/.test(file)?'20261203-dnd-grapple-fortitude':/fh-dnd-(?:engine|sheet|combat|progression|fey-step)\.js$/.test(file)?'20261203-dnd-fey-dragon':/fh-dnd-(?:engine|sheet|combat|keen-mind)\.js$/.test(file)?'20261203-dnd-keen-infernal':/fh-dnd-(?:engine|scene-feats)\.js$/.test(file)?'20261203-dnd-scene-feats':/fh-dnd-(?:sheet|engine|creator-model|progression)\.js$/.test(file)?'20261203-dnd-tool-checks':/fh-(?:dnd-(?:engine|bestiary|combat|spell-actions|encounter-ui|ciphers)|session-coordinator)\.js$/.test(file)?'20261203-dnd-linguist':/fh-(?:dnd-combat|combat-target-port|session-coordinator)\.js$/.test(file)?'20261203-dnd-reach':/fh-dnd-(?:sheet|bestiary|save-adapter|spell-actions)\.js$/.test(file)?'20261203-dnd-dodge':/fh-dnd-feat-strings\.js$/.test(file)?'20261203-dnd-hit-dice-rest':/fh-dnd-rules\.js$/.test(file)?'20261203-dnd-armor-rules':/fh-dnd-(?:clock|strings)\.js$/.test(file)?'20261203-dnd-play-turn':/fh-dnd-(?:creator-model|progression|guided-creator)\.js$/.test(file)?'20261202-dnd-feat-training':/(?:fh-dnd-(?:combat|bestiary|engine|creature-traits|feat-strings)|fh-session-coordinator)\.js$/.test(file)?'20261202-dnd-piercer':/fh-dnd-(?:spell-actions|sheet)\.js$/.test(file)?'20261202-dnd-dote-decisions':/fh-dnd-(?:creature-traits|save-adapter)\.js$/.test(file)?'20261202-dnd-web-turn':/fh-dnd-(damage-ui|creature-spell-reference)\.js$/.test(file)?'20261202-bless-range':file.endsWith('/fh-dnd-bestiary-action-strings.js')?'20261202-prose-icons':/fh-dnd-(encounter-ui|bestiary-ui|creature-trait-ui)\.js$/.test(file)?'20261202-reference-only':/fh-dnd-(creature-traits)\.js$/.test(file)?'20261202-damage-by-type':/fh-dnd-(engine|guided-creator|character-manager|encounter-ui|target-feedback)\.js$/.test(file)?'20261202-damage-help':file.includes('fh-dnd-target-')?'20261202-target-shield':/fh-dnd-(creature-traits|creature-trait-strings|creature-trait-ui|encounter-ui|bestiary|clock|engine|save-adapter|spell-actions)\.js$/.test(file)?'20261202-creature-combat':/fh-dnd-(content-2014|creature-traits|creature-trait-strings|creature-trait-ui|encounter-ui|bestiary|save-adapter)\.js$/.test(file)?'20261202-trait-reference':/fh-dnd-(creature-trait-data|creature-traits|creature-trait-strings|creature-trait-ui|combat|spell-actions|bestiary|encounter-ui)\.js$/.test(file)?'20261202-creature-traits':/fh-dnd-(rules|content-2014|extra-spell-data|extra-spell-strings|content-strings|subclasses|subclass-strings|progression|origin-culture|supplements|supplement-strings|feats|feat-strings|capacities|races|race-strings|backgrounds|background-strings|creator-model|starting-equipment|starting-equipment-strings|rules-strings|sheet|engine|spell-actions|bestiary|bestiary-strings|encounter-ui)\.js$/.test(file)?'20261202-progression':/fh-dnd-(starting-equipment|starting-equipment-strings|background-strings|rules-strings|sheet|engine|save-adapter)\.js$/.test(file)?'20261201-starting-kits':/fh-dnd-(ability-methods|backgrounds|background-strings|engine|spell-actions|bestiary|bestiary-strings|encounter-ui)\.js$/.test(file)?'20261201-backgrounds-methods':/fh-dnd-(races|race-strings|rules-strings|sheet|combat)\.js$/.test(file)?'20261201-base-races':'20261130-target-feedback'), baseURL).href + '"></' + 'script>').join('');
    // La ficha tiene estilos propios: no depender del HUD Legacy retirado.
    const sheetStyle='<link rel="stylesheet" href="'+new URL('./juego/assets/fh-dnd-guided-creator.css?v=20261202-inline-bestiary',baseURL).href+'">'+
      '<link rel="stylesheet" href="'+new URL('./juego/rules/dnd/fh-dnd-combat-overhead.css?v=20261130-target-feedback',baseURL).href+'">'+
      '<link rel="stylesheet" href="'+new URL('./juego/rules/dnd/fh-dnd-target-feedback.css?v=20261202-target-shield',baseURL).href+'">'+
      '<link rel="stylesheet" href="'+new URL('./juego/rules/dnd/fh-dnd-sheet.css?v=20261130-target-feedback',baseURL).href+'">'+
      '<link rel="stylesheet" href="'+new URL('./juego/rules/dnd/fh-dnd-roll-ui.css?v=20261130-target-feedback',baseURL).href+'">';
    const adapters = '<script>window.FHMultimodeCombatAdapters=Object.freeze({dnd:window.FHDndCombat});\n' +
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
        "  point(p){if(!p||!Number.isInteger(p.floor)||!Number.isFinite(floorElev[p.floor])||!Number.isFinite(p.x)||!Number.isFinite(p.z)||p.y!==undefined&&!Number.isFinite(p.y))return null;return {x:p.x,y:floorElev[p.floor]+(p.y||0),z:p.z};},\n"+
        "  canAffect(a,b){return fhWorldClearTrainingLine(a,b);},\n"+
        "  lightLevel(p){if(!p||p.floor!==currentFloor)return null;if(fhNatural?.illuminates(p.x,p.z))return 'bright';const opaque=sightWalls[currentFloor].slice();for(const d of doorList[currentFloor])if(!d.transparent&&!d.passable)opaque.push(d.block);const sources=window.FHLights.sourcesNear(roomLampEntries,lighting,p.floor,p.x,p.z,LOOK_RADIUS,100),strength=Math.max(0,...sources.map(s=>window.FHLights.sourceStrength(s,p.x,p.z,opaque,ForestShared.pointInSight))),r=lighting.range(currentFloor,roomAt(currentFloor,user.x,user.z),!lighting.flicker(performance.now())&&!fhHorrorLightsFail()),distance=Math.hypot(p.x-user.x,p.z-user.z),angle=Math.atan2(p.x-user.x,p.z-user.z),inside=r.beam>0&&Math.cos(angle-Math.atan2(flashDir.x,flashDir.z))>=Math.cos(r.angle);if(inside&&distance<=r.beam&&fhWorldClearTrainingLine({floor:currentFloor,x:user.x,z:user.z},p))return 'bright';return strength>=1?'bright':strength>0?'dim':'darkness';},\n"+
        "  cover(a,b,id){return id==='player'?'none':GameState.dnd?.actors[id]?.mapParticipant?.cover||'none';},\n"+
        "  previewArea(spec){if(this.areaPreview){this.areaPreview.parent?.remove(this.areaPreview);this.areaPreview.geometry.dispose();this.areaPreview.material.dispose();this.areaPreview=null;}if(!spec)return;const edges=(Array.isArray(spec)?spec:[spec]).flatMap(a=>window.FHSpatialArea.create(a).edges()),vertices=edges.flatMap(pair=>pair.flatMap(p=>[p.x,p.y+.04,p.z]));const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));const mesh=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0xd5b56c,transparent:true,opacity:.8,depthWrite:false}));scene.add(mesh);this.areaPreview=mesh;},\n"+
        "  spellLightModels:new Map(),\n"+
        "  renderSpellLights(lights){const live=new Set(lights.map(l=>l.id));for(const [id,l]of this.spellLightModels)if(!live.has(id)){window.FHLights.removeDynamicSource('dnd-spell:'+id);l.parent?.remove(l);l.dispose?.();this.spellLightModels.delete(id);}for(const spec of lights){const p=spec.point,bright=spec.brightFt*.3048,dim=(spec.brightFt+spec.dimFt)*.3048;window.FHLights.setDynamicSource('dnd-spell:'+spec.id,{kind:'spell',floor:p.floor,x:p.x,z:p.z,radius:dim,brightRadius:bright,dimRadius:dim,angleDeg:360});let light=this.spellLightModels.get(spec.id);if(!light){light=new THREE.PointLight(0xffe6ba,.8,dim,2);this.spellLightModels.set(spec.id,light);}if(light.parent!==stories[p.floor])stories[p.floor]?.add(light);light.position.set(p.x,(p.y||0)+1,p.z);light.distance=dim;}visibilityDirty=true;roomLightsDirty=true;},\n"+
        "  zoneModels:new Map(),\n"+
        "  renderSpellZones(zones){const live=new Set(zones.map(z=>z.id));for(const [id,model]of this.zoneModels)if(!live.has(id)){model.parent?.remove(model);model.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});this.zoneModels.delete(id);}for(const z of zones){let group=this.zoneModels.get(z.id);if(group&&z.orbs&&group.userData.orbs===z.orbs){group.userData.center={...z.point};if(group.parent!==stories[z.point.floor])stories[z.point.floor]?.add(group);}if(group&&(JSON.stringify(group.userData.center)!==JSON.stringify(z.point)||group.userData.orbs!==z.orbs)){group.parent?.remove(group);group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});this.zoneModels.delete(z.id);group=null;}if(!group&&z.orbs){group=new THREE.Group();group.userData.center={...z.point};group.userData.orbs=z.orbs;for(let i=0;i<z.orbs;i++){const mote=new THREE.Mesh(new THREE.SphereGeometry(.065,6,4),new THREE.MeshBasicMaterial({color:z.spellId==='xge-corona-de-estrellas'?0xffefbe:0xe78836}));mote.position.set(z.point.x+Math.cos(i*2*Math.PI/z.orbs)*.5,(z.point.y||0)+1.5,z.point.z+Math.sin(i*2*Math.PI/z.orbs)*.5);group.add(mote);}stories[z.point.floor]?.add(group);this.zoneModels.set(z.id,group);}if(!group&&z.weapon){group=new THREE.Group();group.userData.center={...z.point};group.userData.weapon=true;const material=new THREE.MeshLambertMaterial({color:z.spellId==='blade-of-disaster'?0x8972c0:0xc5cbd4,transparent:true,opacity:.8});const blade=new THREE.Mesh(new THREE.ConeGeometry(.12,.95,4),material);blade.position.y=.65;group.add(blade);const guard=new THREE.Mesh(new THREE.BoxGeometry(.5,.07,.09),material.clone());guard.position.y=.18;group.add(guard);const hilt=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.3,6),material.clone());hilt.position.y=0;group.add(hilt);group.position.set(z.point.x,(z.point.y||0)+.6,z.point.z);stories[z.point.floor]?.add(group);this.zoneModels.set(z.id,group);}if(!group){group=new THREE.Group();group.userData.center={...z.point};const edges=window.FHSpatialArea.create(z.area).edges(),vertices=edges.flatMap(pair=>pair.flatMap(p=>[p.x,p.y-floorElev[z.point.floor]+.03,p.z]));const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));group.add(new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0xc5b890,transparent:true,opacity:.25,depthWrite:false})));for(let i=0;i<(z.spellId==='xge-dragon-ilusorio'?0:8);i++){const a=i*Math.PI/4,blade=new THREE.Mesh(new THREE.ConeGeometry(.055,.35,3),new THREE.MeshLambertMaterial({color:0xbac2c9}));blade.position.set(z.point.x+Math.cos(a)*.5,(z.point.y||0)+(i%3-1)*.45,z.point.z+Math.sin(a)*.5);blade.rotation.set(a,Math.PI/4,a+Math.PI/3);group.add(blade);}stories[z.point.floor]?.add(group);this.zoneModels.set(z.id,group);}group.visible=z.point.floor===currentFloor;}},\n"+
        "  animateSpellZones(){const time=performance.now()*.001;for(const group of this.zoneModels.values()){if(group.userData.weapon)continue;const c=group.userData.center;if(group.userData.orbs){for(let i=0;i<group.children.length;i++){const a=time+i*2*Math.PI/group.userData.orbs;group.children[i].position.set(c.x+Math.cos(a)*.5,(c.y||0)+1.5+Math.sin(a*2)*.12,c.z+Math.sin(a)*.5);}continue;}for(let i=1;i<group.children.length;i++){const blade=group.children[i],a=time*2+(i-1)*Math.PI/4;blade.position.set(c.x+Math.cos(a)*.5,(c.y||0)+Math.sin(time*3+i)*.5,c.z+Math.sin(a)*.5);blade.rotation.set(a,a/2,a+Math.PI/3);}}},\n"+
        "  handDoors(p){if(!p||p.floor!==currentFloor)return [];return doorList[currentFloor].filter(d=>d.family==='single'&&!d.locked&&!(d.stairBlockFlag&&GameState.flags[d.stairBlockFlag])&&ForestShared.distanceToSegment(p.x,p.z,d.block)<=1.524+1e-8&&ForestShared.pointInSight(d.cx,d.cz,p,sightWalls[currentFloor],2)).map(d=>({id:d.id,label:'Puerta '+d.id,open:d.open}));},\n"+
        "  handDoor(p,id){if(!this.handDoors(p).some(d=>d.id===id))return false;const d=doorList[currentFloor].find(d=>d.id===id);d.open=d.open!==true;d.target=doorTarget(d);visibilityDirty=true;roomLightsDirty=true;rememberDoor(d);return true;},\n"+
        "  canSee(a,b){if(a.floor!==b.floor||a.floor!==currentFloor)return false;const at=eyeLocation(),params=sightParameters(),opaque=sightWalls[currentFloor].slice();for(const d of doorList[currentFloor])if(!d.transparent&&!d.passable)opaque.push(d.block);for(const e of elevatorPortals[currentFloor]){const c=e.shaftId?elevatorSystem.get(e.shaftId)?.cabin:null;if(c?.floor!==currentFloor||c?.phase!=='open')opaque.push(e.block);}params.sources=window.FHLights.sourcesNear(roomLampEntries,lighting,currentFloor,at.x,at.z,LOOK_RADIUS,12);return litPointVisible(b.x,b.z,at,opaque,params);},\n"+
        "  canOccupy(p){return !playerPose.occupied&&p.floor===currentFloor&&canWalk(p.x,p.z)&&!fhDndTargetPort.list().some(t=>t.floor===p.floor&&Math.hypot(t.x-p.x,t.z-p.z)<PLAYER_RADIUS+.35);},\n"+
        "  pick(x,y){const r=renderer.domElement.getBoundingClientRect();if(!r.width||!r.height||x<r.left||x>r.right||y<r.top||y>r.bottom)return null;const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),cam);const p=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-floorElev[currentFloor]),new THREE.Vector3());return p?{floor:currentFloor,x:p.x,z:p.z}:null;},\n"+
        "  walkFeet(dx,dz){if(playerPose.occupied||occupiedShaft()||stairTravel)return 0;const m=walk(dx*.3048,dz*.3048,false,true);if(m>0){visibilityDirty=true;roomLightsDirty=true;GameState.player={...GameState.player,floorId:DATA.floors[currentFloor].id,x:user.x,z:user.z};}return m;},\n"+
        "  move(p){const previous={...user},saved=GameState.player;user.x=p.x;user.z=p.z;user.vx=user.vz=0;GameState.player={...saved,x:p.x,z:p.z};visibilityDirty=true;roomLightsDirty=true;return ()=>{Object.assign(user,previous);GameState.player=saved;visibilityDirty=true;roomLightsDirty=true;};}\n"+
        " },\n"+
        " participantMap:(()=>{const models=new Map();const colors={ally:0x338a80,neutral:0xc2a34f,hostile:0xa64e51};let gleam=null;\n"+
        " function renderGleam(p){if(!p||!stories[p.floor]){if(gleam)gleam.visible=false;return 0;}const xyz=[],reach=9.144,param=(p,a,b)=>{const x=a.x*CELL-p.x,z=a.y*CELL-p.z,dx=(b.x-a.x)*CELL,dz=(b.y-a.y)*CELL,d=dx*dx+dz*dz;if(!d)return null;const m=x*dx+z*dz,disc=m*m-d*(x*x+z*z-reach*reach);if(disc<=0)return null;const lo=Math.max(0,(-m-Math.sqrt(disc))/d),hi=Math.min(1,(-m+Math.sqrt(disc))/d);return hi>lo?[p.x+x+lo*dx,p.z+z+lo*dz,p.x+x+hi*dx,p.z+z+hi*dz]:null;};\n"+
        "  for(const item of DATA.floors[p.floor]?.items||[]){if(!['wall','door'].includes(item.type)||!item.a||!item.b)continue;const line=param(p,item.a,item.b);if(!line)continue;const [x,z,u,v]=line,h=Math.min(4.0,Math.max(.4,(item.heightFt||10)*.3048));xyz.push(x,.07,z,u,.07,v,x,h,z,u,h,v);if(Math.hypot(x-p.x,z-p.z)<reach-.01)xyz.push(x,.07,z,x,h,z);if(Math.hypot(u-p.x,v-p.z)<reach-.01)xyz.push(u,.07,v,u,h,v);}\n"+
        "  if(!gleam){gleam=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x77cfff,transparent:true,opacity:.28,depthTest:false,depthWrite:false}));gleam.renderOrder=18;}\n"+
        "  if(gleam.parent!==stories[p.floor])stories[p.floor].add(gleam);gleam.geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));gleam.frustumCulled=false;gleam.visible=xyz.length>0;return xyz.length/6;}return {\n"+
        " render(rows,origin){const lines=renderGleam(origin);let spectra=0;for(const [id,group]of models)if(!rows.some(row=>row.id===id)){group.removeFromParent();group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});models.delete(id);}for(const row of rows){const p=row.position;if(!stories[p.floor])continue;let group=models.get(row.id);if(!group){group=new THREE.Group();const body=new THREE.Mesh(new THREE.CylinderGeometry(.22,.33,1.05,10),new THREE.MeshLambertMaterial({color:colors[row.relation]}));body.position.y=.53;group.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),new THREE.MeshLambertMaterial({color:0xdcc8a9}));head.position.y=1.16;group.add(head);models.set(row.id,group);}if(group.parent!==stories[p.floor])stories[p.floor].add(group);group.position.set(p.x,0,p.z);group.scale.setScalar(row.sizeShift===1?2:row.sizeShift===-1?.5:1);group.visible=row.alive;const ghost=row.spectral===true;if(ghost)spectra++;if(group.userData.spectral!==ghost||group.userData.relation!==row.relation){group.userData.spectral=ghost;group.userData.relation=row.relation;group.children.forEach((part,index)=>{part.renderOrder=ghost?20:0;part.material.color.setHex(ghost?0x8bd8ff:index?0xdcc8a9:colors[row.relation]);part.material.transparent=ghost;part.material.opacity=ghost?.58:1;part.material.depthTest=!ghost;part.material.depthWrite=!ghost;part.material.needsUpdate=true;});}}renderer.domElement.dataset.fhSpectralCreatures=String(spectra);renderer.domElement.dataset.fhSpectralEdges=String(lines);},\n"+
        " readHead(id){const g=models.get(id);return g?.visible&&g.parent===stories[currentFloor]?window.FHMoodFearUI?.project(THREE,cam,renderer,g.localToWorld(new THREE.Vector3(0,1.5,0))):null;},\n"+
        " canReach:fhWorldClearTrainingLine,\n"+
        " clear(){if(gleam){gleam.removeFromParent();gleam.geometry.dispose();gleam.material.dispose();gleam=null;}delete renderer.domElement.dataset.fhSpectralCreatures;delete renderer.domElement.dataset.fhSpectralEdges;for(const g of models.values()){g.removeFromParent();g.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}models.clear();}\n"+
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
      once('d.open=!d.open;d.target=doorTarget(d);visibilityDirty=true;roomLightsDirty=true;rememberDoor(d);',
       'd.open=!d.open;d.target=doorTarget(d);visibilityDirty=true;roomLightsDirty=true;fhDndClock?.action();rememberDoor(d);');
      once('if(stairTravel){const travel=stairTravel;travel.t=Math.min(1,travel.t+dt/Math.max(.35,travel.duration));',
       'if(stairTravel){const travel=stairTravel,fhDndPreviousStairT=travel.t;travel.t=Math.min(1,travel.t+dt/Math.max(.35,travel.duration));');
      once('const step=Math.hypot(user.x-px,user.z-pz);user.walking=',
       'const step=Math.hypot(user.x-px,user.z-pz);fhDndClock?.move(Math.hypot(step,(travel.vertical-travel.startHeight)*(travel.t-fhDndPreviousStairT)));user.walking=');
    }
    const headEnd = doc.indexOf('</head>');
    if (headEnd < 0) throw Error('SAVE_ENGINE_HEAD_MISSING');
    return doc.slice(0, headEnd) + sheetStyle + scripts + adapters + doc.slice(headEnd);
  }
  return Object.freeze({ patch });
});
