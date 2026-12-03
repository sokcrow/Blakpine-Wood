'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['keen-mind','infernal-constitution']){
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
   if(id==='infernal-constitution'){b.speciesId='tiefling';b.raceChoices.languages=[];}
   const setup=await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {int:p.abilities.int,con:p.abilities.con,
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
   await choose(setup.ability,id==='keen-mind'?'int':'con');
   await click(next);
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);await dialog.waitFor({state:'detached'});
   const scores=await page.evaluate(()=>FHDndCharacterManager.registry(localStorage).current().sheet.abilities);
   assert.equal(scores.int,setup.int+(id==='keen-mind'?1:0));
   assert.equal(scores.con,setup.con+(id==='infernal-constitution'?1:0));
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   let frame=page.frameLocator('#play3dFrame');
   const menu=async()=>{
    const status=frame.getByRole('tab',{name:'Estado',exact:true});
    if(!await status.isVisible())await click(frame.locator('#fhMenuToggle'));
    if((await status.getAttribute('aria-selected'))!=='true')await click(status);
   };
   const open=async(panel)=>{if((await panel.getAttribute('open'))===null)await click(panel.locator('summary').first());};
   await menu();
   if(id==='keen-mind'){
    const panel=frame.locator('.dnd-keen-mind');
    await open(panel);
    const compass=panel.locator('output').first(),solar=panel.locator('output').last();
    assert.match(await compass.innerText(),/aún no ha indicado el norte/);
    const north=panel.getByLabel('Norte del plano según el DM');
    await north.selectOption('up');
    await click(panel.getByRole('button',{name:'Guardar referencia de norte'}));
    const up=await compass.innerText();assert.match(up,/^Norte /);
    await north.selectOption('down');
    await click(panel.getByRole('button',{name:'Guardar referencia de norte'}));
    assert.notEqual(await compass.innerText(),up);
    const until=async()=>[...(await solar.innerText()).matchAll(/(\d+) h (\d+) min/g)].map(m=>Number(m[1])*60+Number(m[2]));
    const before=await until();assert.equal(before.length,2,await solar.innerText());
    await click(frame.getByRole('button',{name:'Avanzar 1 h (descanso)',exact:true}));
    assert.deepEqual(await until(),before.map(n=>(n-60+1440)%1440||1440));
    await panel.getByLabel('Origen del recuerdo').selectOption('oí');
    await panel.getByLabel('Detalle que viste u oíste').fill('El puente cierra al ocaso.');
    await click(panel.getByRole('button',{name:'Registrar recuerdo'}));
    assert.match(await panel.locator('ul').innerText(),/Lo oí: El puente cierra al ocaso/);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.evaluate(map=>importProject(map),map);
    if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
    await click(modes);await click(page.locator('#fhModesDndLocal'));if(await start.isVisible())await click(start);
    await click(dialog.locator('.dnd-saved-characters > summary'));
    await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
    await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});await menu();await open(panel);
    assert.equal(await north.inputValue(),'down');
    assert.match(await panel.locator('ul').innerText(),/Lo oí: El puente cierra al ocaso/);
   }else{
    const p=await page.evaluate(()=>FHDndCharacterManager.registry(localStorage).current().sheet);
    assert.deepEqual(new Set(p.features.race.resistances),new Set(['fire','cold','poison']));
    const panel=frame.locator('.dnd-test-panel');await open(panel);
    await panel.getByLabel('Seleccionar salvación').selectOption('con');
    await panel.getByLabel('Dificultad (CD)').fill('15');
    const flag=panel.getByRole('checkbox',{name:'Esta salvación evita quedar Envenenado',exact:true});
    const doSave=panel.getByRole('button',{name:'Lanzar salvación',exact:true});
    const body=frame.locator('body'),result=frame.locator('.dnd-roll-result');
    const rolls=values=>body.evaluate((_,v)=>{window.testSceneDice=v;},values);
    await rolls([0,.91]);await click(doSave);
    assert.match(await result.innerText(),/FALLO/);
    assert.equal(await body.evaluate(()=>window.testSceneDice.length),1);
    await click(flag);await rolls([0,.91]);await click(doSave);
    assert.match(await result.innerText(),/ÉXITO/);
    assert.equal(await body.evaluate(()=>window.testSceneDice.length),0);
    assert.equal(await flag.isChecked(),false);
    // Se prueba el mismo motor de daño que usa una criatura al impactar en 3D.
    const packets=await body.evaluate(()=>{
     const s=FHDndCombatSession;
     return ['white-dragon-wyrmling','green-dragon-wyrmling'].map((id,i)=>{
      const actorId='infernal-check-'+i;
      s.addCreature(id,actorId);window.testSceneDice=[.90,.52,.52,.52,.52];
      const res=s.creatureAction({actorId,targetId:'player',actionId:'action-0'}).lastEncounterAction;
      return res.damageBreakdown.map(({type,rolled,applied})=>({type,rolled,applied}));
     });
    });
    for(const [i,type]of ['cold','poison'].entries()){
     const typed=packets[i].find(d=>d.type===type),other=packets[i].find(d=>d.type==='piercing');
     assert.ok(typed.rolled>1);
     assert.equal(typed.applied,Math.floor(typed.rolled/2));assert.equal(other.applied,other.rolled);
    }
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado desde el creador hasta la escena 3D');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
