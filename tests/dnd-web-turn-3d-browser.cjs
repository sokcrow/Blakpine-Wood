'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   await page.route('**/*',r=>{
    const u=r.request().url();if(u.startsWith(base)||u.startsWith('data:'))return r.continue();
    if(u.includes('/three')&&u.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
    return r.abort();
   });
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(mobile=>{
    // Verifica el camino sin fullscreen: Chromium headless puede ocultar el creador fuera de la capa fullscreen.
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;
    Math.random=()=>window.dndWebTestDice?.length?window.dndWebTestDice.shift():random();
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   await page.evaluate(map=>{
    const p=FHDndSheet.createPilot();p.name='Prueba de Telaraña';
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    // El marcador neutro sitúa la ficha provisional sin añadir IA, modelos ni otro mapa.
    const marker=map.floors[0].items.find(i=>i.id==='dummy_dnd');marker.id='spider-test';marker.blocksMovement=false;
    importProject(map);
   },map);
   const modes=page.locator('#fhModesBtn');
   if(!await modes.isVisible())await page.locator('#subbar > .fh-overflow-toggle').click();
   await modes.click();await page.locator('#fhModesDndLocal').click();
   const gate=page.locator('#play3dLandscapeStart');
   if(await gate.isVisible())await gate.click();
   const dialog=page.locator('#fh-dnd-guided-creator');
   await dialog.locator('.dnd-saved-characters > summary').click();
   await dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}).click();
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   const frame=page.frameLocator('#play3dFrame'),body=frame.locator('body');
   const pre=await body.evaluate(()=>{
    const s=FHDndCombatSession,marker=FHTrainingDummyRuntime.visual('spider-test');
    s.addCreature('giant-spider','spider-test');
    s.creatureTurn({actorId:'spider-test',phase:'start'});
    // No se recibe contexto fabricado. El mapa comprueba proximidad, piso y línea.
    window.dndWebTestDice=[.99];
    const hit=s.creatureAction({actorId:'spider-test',targetId:'player',actionId:'action-1'});
    s.spendReaction('player');
    const reactsBefore=s.canReact('player');
    s.creatureTurn({actorId:'spider-test',phase:'end'});
    s.creatureTurn({actorId:'player',phase:'start'});
    const reactsAfter=s.canReact('player');
    FHPlayerMenu.openSection('status');
    return {mode:s.getStatus().rulesetId,canMove:s.canMove(),marker:!!marker,applied:hit.lastEncounterAction.web.applied,reactsBefore,reactsAfter};
   });
   assert.deepEqual(pre,{mode:'dnd',canMove:false,marker:true,applied:true,reactsBefore:false,reactsAfter:true});
   await body.evaluate(()=>{window.dndWebTestDice=[.99];});
   const button=frame.getByRole('button',{name:'Soltarse de la telaraña · Fuerza CD 12'});
   if(mobile)await button.tap();else await button.click();
   assert.equal(await body.evaluate(()=>FHDndCombatSession.canMove()),true);
   assert.equal(await button.isVisible(),false);
   assert.deepEqual(errors,[]);
   console.log((mobile?'Móvil emulado horizontal':'Escritorio')+': Telaraña → Apresado → Fuerza CD 12, reacción recuperada en turno propio.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
