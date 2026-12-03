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
   page.setDefaultTimeout(15000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(mobile=>{
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;
    Math.random=()=>window.armorTestDice?.length?window.armorTestDice.shift():random();
   },mobile);
   async function prepare(master,heavy=false){
    await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
    await page.evaluate(({map,master,heavy})=>{
     const p=FHDndSheet.createPilot();p.name='Prueba de armadura';p.armorClass=master?18:17;p.abilities.dex=16;
     p.features.creation={input:{armorId:heavy?'chain':'half-plate'}};
     p.features.feats=heavy?[{id:'heavy-armor-master'}]:master?[{id:'medium-armor-master'}]:[];
     if(heavy)p.hp=p.maxHp=20;
     FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
     if(heavy)map.floors[0].items.find(i=>i.id==='dummy_dnd').id='armor-goblin';
     importProject(map);
    },{map,master,heavy});
    const modes=page.locator('#fhModesBtn');
    if(!await modes.isVisible())await page.locator('#subbar > .fh-overflow-toggle').click();
    await modes.click();await page.locator('#fhModesDndLocal').click();
    const gate=page.locator('#play3dLandscapeStart');
    if(await gate.isVisible())await gate.click();
    const dialog=page.locator('#fh-dnd-guided-creator');
    await dialog.locator('.dnd-saved-characters > summary').click();
    await dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}).last().click();
    await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
    return page.frameLocator('#play3dFrame');
   }
   async function stealth(master){
    const frame=await prepare(master);
    await frame.locator('body').evaluate(()=>FHPlayerMenu.openSection('status'));
    await frame.locator('.dnd-test-panel > summary').click();
    await frame.locator('.dnd-test-panel select').nth(1).selectOption('stealth');
    await frame.locator('.dnd-test-panel .dnd-roll-row').last().getByRole('button').click();
    const roll=frame.getByRole('dialog',{name:'Tirada D20'});
    const message=await roll.innerText();
    if(master){assert.doesNotMatch(message,/Ventaja|Desventaja/);assert.match(message,/60 %/);}
    else{assert.match(message,/Desventaja/);assert.match(message,/36 %/);}
    await roll.getByRole('button',{name:'Cancelar'}).click();
   }
   await stealth(false);
   // Isolate the second character's registry and per-session world state.
   await page.context().clearCookies();
   await page.evaluate(()=>localStorage.clear());
   await stealth(true);
   await page.evaluate(()=>localStorage.clear());
   const heavy=await prepare(false,true);
   const damage=await heavy.locator('body').evaluate(()=>{
    const s=FHDndCombatSession;
    s.addCreature('goblin','armor-goblin');
    s.creatureTurn({actorId:'armor-goblin',phase:'start'});
    window.armorTestDice=[.7,.4];
    const hit=s.creatureAction({actorId:'armor-goblin',targetId:'player',actionId:'action-0'});
    return {damage:hit.lastEncounterAction.damage,hp:hit.player.hp};
   });
   assert.deepEqual(damage,{damage:2,hp:18});
   assert.deepEqual(errors,[]);
   console.log((mobile?'Móvil emulado horizontal':'Escritorio')+': Sigilo con media armadura, desventaja sin la dote y tirada normal con la dote; la armadura pesada reduce el golpe de 5 a 2 PG.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
