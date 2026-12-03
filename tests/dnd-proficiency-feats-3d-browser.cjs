'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['prodigy','skilled']){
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
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const b=input('fighter',3);b.name='Prueba de '+id;
   const setup=await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {inventory:p.inventory,levelUp:t.levelUp,prefix:t.level+' 4 · ',advancement:t.advancement,feat:t.feat,
     skill:f.skill,expertise:f.expertise,tool:f.tool,language:f.language,proficiency:f.proficiency};
   },{b,map});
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
   await click(next);
   if(id==='prodigy'){
    await choose(setup.skill,'medicine');await choose(setup.expertise,'athletics');
    await choose(setup.tool,'cooks');await choose(setup.language,'draconic');
   }else{
    const options=['tool:smiths','skill:medicine','tool:carpenters'];
    for(let j=0;j<options.length;j++)await choose(setup.proficiency+' '+(j+1),options[j]);
   }
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);await dialog.waitFor({state:'detached'});
   const inventory=await page.evaluate(()=>FHDndCharacterManager.registry(localStorage).current().sheet.inventory);
   assert.deepEqual(inventory,setup.inventory);
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   const frame=page.frameLocator('#play3dFrame');
   const actualFrame=await (await page.locator('#play3dFrame').elementHandle()).contentFrame();
   const menu=async()=>{
    const status=frame.getByRole('tab',{name:'Estado',exact:true});
    if(!await status.isVisible())await click(frame.locator('#fhMenuToggle'));
    if((await status.getAttribute('aria-selected'))!=='true')await click(status);
   };
   const openPanel=async(panel)=>{if((await panel.getAttribute('open'))===null)await click(panel.locator('summary').first());};
   const testD20=async(label,mod,success)=>{
    const modal=frame.getByRole('dialog',{name:'Tirada D20'});
    assert.match(await modal.locator('.dnd-roll-formula').innerText(),new RegExp('D20 \\+'+mod+'$'));
    await modal.locator('.dnd-roll-formula').evaluate(formula=>{
     window.testToolRoll=null;
     const watch=new MutationObserver(()=>{
      if(!formula.textContent.includes(' = '))return;
      const result=formula.closest('[role="dialog"]');
      window.testToolRoll={formula:formula.textContent,outcome:result.querySelector('.dnd-roll-hint').textContent};
      watch.disconnect();
     });
     watch.observe(formula,{subtree:true,childList:true,characterData:true});
    });
    await click(modal.getByRole('button',{name:'Tirar D20'}));
    const res=await (await actualFrame.waitForFunction(()=>window.testToolRoll,null,{timeout:22000})).jsonValue();
    assert.ok(res.formula.startsWith(label+' · '),res.formula);
    const match=res.formula.match(/(\d+) \+(\d+) = (\d+)$/);
    assert.ok(match,res.formula);assert.equal(Number(match[2]),mod);
    assert.equal(Number(match[1])+mod,Number(match[3]));
    if(success!==undefined)assert.equal(res.outcome,success?'ÉXITO':'FALLO');
    await modal.waitFor({state:'detached',timeout:10000});
   };
   const skillCheck=async(id,label,mod)=>{
    await menu();
    const panel=frame.locator('.dnd-test-panel');await openPanel(panel);
    await panel.getByLabel('Seleccionar habilidad').selectOption(id);
    await panel.getByLabel('Dificultad (CD)').fill('1');
    await click(panel.getByRole('button',{name:'Probar habilidad'}));await testD20(label,mod,true);
   };
   const toolCheck=async(id,ability,expected,label,cd,mod)=>{
    await menu();const panel=frame.locator('.dnd-tool-check');await openPanel(panel);
    const roll=panel.getByRole('button',{name:'Tirar con herramienta'});
    await panel.getByLabel('Herramienta',{exact:true}).selectOption(id);
    await panel.getByLabel('Característica de la prueba').selectOption(ability);
    await panel.getByLabel('Dificultad de herramienta (CD)').fill(String(cd));
    assert.equal(await panel.getByText(expected,{exact:true}).isVisible(),true);
    await click(roll);await testD20(label,mod,cd===1);
   };
   await menu();
   if(id==='prodigy'){
    const lang=frame.locator('.dnd-known-languages');await openPanel(lang);assert.match(await lang.innerText(),/Dracónico/i);
    await skillCheck('athletics','Atletismo',7);
    await skillCheck('medicine','Medicina',2);
    await toolCheck('cooks','int','Con competencia','Utensilios de cocinero (INT)',1,3);
    await toolCheck('smiths','int','Sin competencia','Herramientas de herrero (INT)',100,1);
   }else{
    await skillCheck('medicine','Medicina',2);
    await toolCheck('smiths','str','Con competencia','Herramientas de herrero (FUE)',1,5);
    await toolCheck('carpenters','int','Con competencia','Herramientas de carpintero (INT)',1,3);
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+'; elecciones guardadas, tiradas en 3D y equipo sin cambios');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
