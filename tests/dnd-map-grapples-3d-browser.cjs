'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['grappler','tavern-brawler'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   await page.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base)||url.startsWith('data:'))return r.continue();
    if(url.includes('/three')&&url.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
    return r.abort();
   });
   await page.addInitScript(mobile=>{
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;Math.random=()=>window.testSceneDice?.length?window.testSceneDice.shift():random();
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const b=input('fighter',3);b.name='Prueba de '+id;
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {dex:p.abilities.dex,con:p.abilities.con,skill:f.skill,
     ability:f.ability,levelUp:t.levelUp,prefix:t.level+' 4 · ',advancement:t.advancement,feat:t.feat};
   },{b,map,id});
   const click=el=>mobile?el.tap():el.click();
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await click(start);
   const dialog=page.locator('#fh-dnd-guided-creator'),next=dialog.locator('.dnd-creator-primary');
   await click(dialog.locator('.dnd-saved-characters > summary'));
   await click(dialog.getByRole('button',{name:setup.levelUp,exact:true}));
   for(let i=0;i<3;i++)await click(next);
   const choose=(label,value)=>dialog.getByLabel(setup.prefix+label,{exact:true}).selectOption(value);
   await choose(setup.advancement,'feat');await choose(setup.feat,id);
   if(id==='tavern-brawler')await choose(setup.ability,'str');
   await click(next);
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);await dialog.waitFor({state:'detached'});
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   let frame=page.frameLocator('#play3dFrame');
   const menu=async()=>{
    const status=frame.getByRole('tab',{name:'Estado',exact:true});
    if(!await status.isVisible())await click(frame.locator('#fhMenuToggle'));
    if((await status.getAttribute('aria-selected'))!=='true')await click(status);
   };
   const open=async(panel)=>{if((await panel.getAttribute('open'))===null)await click(panel.locator('summary').first());};
   await menu();
   const body=frame.locator('body');
   const rolls=values=>body.evaluate((_,v)=>{window.testSceneDice=v;},values);
   const button=name=>frame.getByRole('button',{name,exact:true});
   const waitRound=frame.getByRole('button',{name:/Cerrar ronda/});
   const panel=frame.locator('.dnd-map-participants');
   await open(panel);
   await panel.getByLabel('Criatura de D&D',{exact:true}).selectOption('goblin');
   await panel.getByLabel('Relación de la criatura',{exact:true}).selectOption('neutral');
   await click(panel.getByRole('button',{name:'Colocar criatura en el mapa'}));
   const picker=frame.getByRole('dialog',{name:'Colocar criatura del mapa'});
   await click(picker.getByRole('button',{name:'5 ft arriba en el plano',exact:true}));
   await picker.waitFor({state:'detached'});
   await menu();await open(panel);
   const action=frame.locator('.dnd-action-panel');
   const target=action.locator('select').nth(1);
   const weapons=action.locator('select').first();
   assert.match(await target.locator('option[value="map-creature-1"]').innerText(),/Neutral/);
   await target.selectOption('map-creature-1');
   await click(button('Rondas'));
   await click(panel.getByLabel('El DM confirma una mano libre'));
   await panel.getByLabel('Defensa de la criatura').selectOption('acrobatics');
   const attack=action.getByRole('button',{name:'Atacar (F)'});
   await body.evaluate(()=>{window.hitMessages=[];new MutationObserver(records=>{
    for(const r of records)for(const node of r.addedNodes)if(node.classList?.contains('dnd-target-float'))window.hitMessages.push(node.textContent.trim());
   }).observe(document.body,{childList:true});});
   if(id==='grappler'){
    await rolls([.75,.25]);await click(panel.getByRole('button',{name:'Agarrar criatura',exact:true}));
    assert.match(await panel.getByRole('status').innerText(),/La criatura queda Agarrada/);
    assert.ok(await attack.isDisabled());
    await click(waitRound);assert.match(await panel.innerText(),/Turno: .*Neutral/);
    await click(waitRound);
    await rolls([.10,.70,0,0]);await click(attack);
    const hits=await body.evaluate(()=>window.hitMessages);
    assert.equal(hits.length,1);assert.ok(Number(hits[0])>0,JSON.stringify(hits));
    await click(waitRound);await click(waitRound);
    await rolls([.75,.25]);await click(panel.getByRole('button',{name:'Inmovilizar a la criatura agarrada'}));
    assert.match(await panel.getByRole('status').innerText(),/Ambos quedan Apresados/);
    assert.equal(await body.evaluate(()=>FHDndCombatSession.canMove()),false);
    await click(panel.getByRole('button',{name:'Soltar criatura'}));
    assert.equal(await body.evaluate(()=>FHDndCombatSession.canMove()),true);
   }else{
    const roll=panel.getByRole('button',{name:'Agarrar como acción adicional'});
    assert.ok(await roll.isDisabled());
    await weapons.selectOption('improvised-bludgeoning');
    await rolls([.8,0]);await click(attack);
    assert.equal(await body.evaluate(()=>window.hitMessages[0]),'4');
    assert.equal(await roll.isDisabled(),false);
    await rolls([.75,.25]);await click(roll);
    assert.match(await panel.getByRole('status').innerText(),/La criatura queda Agarrada/);
    assert.ok(await roll.isDisabled());
    assert.ok(await attack.isDisabled());
   }
   // Reabrir la partida normal: la criatura sigue en el selector y conserva su relación.
   await page.reload({waitUntil:'domcontentloaded'});
   await page.evaluate(map=>importProject(map),map);
   if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));if(await start.isVisible())await click(start);
   await click(dialog.locator('.dnd-saved-characters > summary'));
   await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});await menu();
   assert.match(await target.locator('option[value="map-creature-1"]').innerText(),/Neutral/);
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado desde el creador hasta la escena 3D');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
