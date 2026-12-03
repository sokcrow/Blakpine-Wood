'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['observant','actor']){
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
   const setup=await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    const overview=FHDndSheet.overview(p);
    return {int:p.abilities.int,cha:p.abilities.cha,perception:overview.passivePerception,investigation:overview.passiveInvestigation,
     ability:f.ability,levelUp:t.levelUp,prefix:t.level+' 4 · ',advancement:t.advancement,feat:t.feat};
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
   await choose(setup.ability,id==='observant'?'int':'cha');
   await click(next);
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);await dialog.waitFor({state:'detached'});
   const scores=await page.evaluate(()=>FHDndCharacterManager.registry(localStorage).current().sheet.abilities);
   assert.equal(scores.int,setup.int+(id==='observant'?1:0));
   assert.equal(scores.cha,setup.cha+(id==='actor'?1:0));
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   let frame=page.frameLocator('#play3dFrame');
   const menu=async()=>{
    const status=frame.getByRole('tab',{name:'Estado',exact:true});
    if(!await status.isVisible())await click(frame.locator('#fhMenuToggle'));
    if((await status.getAttribute('aria-selected'))!=='true')await click(status);
   };
   const open=async(panel)=>{if((await panel.getAttribute('open'))===null)await click(panel.locator('summary').first());};
   await menu();
   if(id==='observant'){
    const p=frame.locator('.dnd-lip-read');
    await open(p);
    assert.match(await p.innerText(),new RegExp('Percepción pasiva '+(setup.perception+5)+' · Investigación pasiva '+(setup.investigation+6)));
    const read=p.getByRole('button',{name:'Leer labios',exact:true}),result=p.getByRole('status');
    const language=p.getByLabel('Idioma que está hablando');
    await language.selectOption('elvish');
    await click(read);assert.match(await result.innerText(),/No ves su boca/);
    await click(p.getByLabel('Veo la boca mientras habla'));
    await language.selectOption('draconic');
    await click(read);assert.match(await result.innerText(),/No entiendes/);
    await language.selectOption('elvish');
    await click(read);assert.match(await result.innerText(),/Puedes leer los labios/);
    assert.equal(await frame.getByRole('dialog',{name:'Tirada D20'}).count(),0);
   }else{
    const p=frame.locator('.dnd-mimicry');await open(p);
    const register=p.getByRole('button',{name:'Registrar imitación'}),name=p.getByLabel('Nombre de la voz o sonido'),
     duration=p.getByLabel('Segundos escuchados'),heard=p.getByLabel('El DM confirma que lo escuché'),studied=p.getByLabel('Imitación estudiada');
    await name.fill('Vigía');await duration.fill('60');await click(register);
    assert.equal(await studied.locator('option').count(),1);
    await click(heard);await duration.fill('59');await click(register);assert.equal(await studied.locator('option').count(),1);
    await duration.fill('60');await click(register);assert.match(await p.innerText(),/Imitación registrada/);
    await p.getByLabel('Tipo de imitación').selectOption('sound');await name.fill('Gruñido');
    await duration.fill('61');await click(heard);await click(register);
    assert.deepEqual(await studied.locator('option').allTextContents(),['Selecciona una imitación estudiada','Voz: Vigía','Sonido: Gruñido']);
    const rolls=values=>frame.locator('body').evaluate((_,v)=>{window.testSceneDice=v;},values);
    await p.getByLabel('Modificador de Perspicacia del oyente').fill('0');
    const oppose=p.getByRole('button',{name:'Enfrentar Engaño y Perspicacia'});
    await rolls([.46,.46]);await click(oppose);assert.match(await p.innerText(),/Engaño: 10 \+ 0 = 10 · Perspicacia: 10 \+ 0 = 10. Empate/);
    await rolls([0,.96]);await click(oppose);assert.match(await p.innerText(),/El oyente detecta/);
    await studied.selectOption('0');await click(p.getByLabel('Me hago pasar por otra persona',{exact:true}));
    await rolls([0,.96,.46]);await click(oppose);assert.match(await p.innerText(),/Engaño: 1\/20 → 20 \+ 0 = 20.*La imitación no se delata/);
    const tests=frame.locator('.dnd-test-panel'),skill=tests.getByLabel('Seleccionar habilidad'),run=tests.getByRole('button',{name:'Probar habilidad'});
    const modal=frame.getByRole('dialog',{name:'Tirada D20'});
    for(const [kind,marked,want] of [['deception',false,false],['deception',true,true],['performance',true,true],['persuasion',false,false]]){
     await menu();await open(tests);await skill.selectOption(kind);
     const acting=tests.getByLabel('Actor: me hago pasar por otra persona');
     if(kind==='persuasion')assert.equal(await acting.isVisible(),false);
     else if((await acting.isChecked())!==marked)await click(acting);
     await click(run);
     assert.equal(await modal.getByText('Ventaja',{exact:true}).count(),want?1:0);
     await click(modal.getByRole('button',{name:'Cancelar'}));await modal.waitFor({state:'detached'});
    }
    // El mismo personaje reabre sus imitaciones guardadas sin volver a registrarlas.
    await page.reload({waitUntil:'domcontentloaded'});
    await page.evaluate(map=>importProject(map),map);
    if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
    await click(modes);await click(page.locator('#fhModesDndLocal'));if(await start.isVisible())await click(start);
    await click(dialog.locator('.dnd-saved-characters > summary'));
    await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
    await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});await menu();
    await open(frame.locator('.dnd-mimicry'));
    assert.deepEqual(await studied.locator('option').allTextContents(),['Selecciona una imitación estudiada','Voz: Vigía','Sonido: Gruñido']);
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado desde el creador hasta la escena 3D');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
