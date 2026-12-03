'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['dragon-hide','fey-teleportation'].filter(id=>!process.argv[3]||process.argv[3]===id)){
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
   if(id==='dragon-hide'){b.speciesId='dragonborn';b.raceChoices.languages=[];b.raceChoices.ancestry='red';}
   else{b.speciesId='elf';b.subraceId='high';b.raceChoices.languages=['dwarvish'];b.raceChoices.cantrip='minor-illusion';b.raceSkillReplacements=['arcana'];}
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(i=>i.type==='spawn'),dummy=floor.items.find(i=>i.id==='dummy_dnd');
    dummy.x=spawn.x+(id==='dragon-hide'?.6:1);dummy.y=spawn.y;dummy.blocksMovement=false;
    if(id==='fey-teleportation'){map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};}
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {int:p.abilities.int,str:p.abilities.str,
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
   await choose(setup.ability,id==='dragon-hide'?'str':'int');
   await click(next);
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   if(id==='dragon-hide'){
    await click(dialog.getByRole('button',{name:'Sin armadura',exact:true}));
    const shield=dialog.getByRole('checkbox',{name:'Escudo (+2 CA)',exact:true});
    if(await shield.count()&&await shield.isChecked())await click(shield);
   }
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);await dialog.waitFor({state:'detached'});
   const scores=await page.evaluate(()=>FHDndCharacterManager.registry(localStorage).current().sheet.abilities);
   assert.equal(scores.int,setup.int+(id==='fey-teleportation'?1:0));
   assert.equal(scores.str,setup.str+(id==='dragon-hide'?1:0));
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
   if(id==='dragon-hide'){
    const card=frame.locator('.dnd-sheet-vitals .dnd-stat-card').filter({has:frame.getByText('CA',{exact:true})});
    assert.equal(await card.locator('.dnd-stat-value').innerText(),String(13+Math.floor((scores.dex-10)/2)));
    const action=frame.locator('.dnd-action-panel'),weapon=action.locator('select').first();
    assert.equal(await weapon.locator('option[value="dragon-claws"]').count(),0);
    await click(action.getByRole('button',{name:'Extender garras dracónicas'}));
    await weapon.selectOption('dragon-claws');
    assert.equal(await body.evaluate(()=>FHDndCombatSession.getStatus().connected),true);
    await action.locator('select').nth(1).selectOption('dummy_dnd');
    await body.evaluate(()=>{
     window.testDamage=[];window.testSceneDice=[.8,0];
     new MutationObserver(records=>{
      for(const record of records)for(const e of record.addedNodes)
       if(e.classList?.contains('dnd-target-float'))window.testDamage.push(e.textContent.trim());
     }).observe(document.body,{childList:true});
    });
    await click(action.getByRole('button',{name:'Atacar (F)',exact:true}));
    assert.deepEqual(await body.evaluate(()=>window.testDamage),[String(1+Math.floor((scores.str-10)/2))]);
    await click(action.getByRole('button',{name:'Retraer garras dracónicas'}));
    assert.equal(await weapon.locator('option[value="dragon-claws"]').count(),0);
    assert.notEqual(await weapon.inputValue(),'dragon-claws');
   }else{
    const lang=frame.locator('.dnd-known-languages');await open(lang);
    assert.match(await lang.innerText(),/Silvano/i);
    const panel=frame.locator('.dnd-fey-step');await open(panel);
    const cast=panel.getByRole('button',{name:'Paso brumoso · Elegir destino',exact:true}),picker=frame.getByRole('dialog',{name:'Destino de Paso brumoso'});
    const balance=panel.locator('.dnd-fey-balance');
    const pos=()=>body.evaluate(()=>window.ForestHorrorGame.position);
    const origin=await pos();
    await click(cast);await click(picker.getByRole('button',{name:'Cancelar Paso brumoso'}));
    await menu();await open(panel);assert.match(await balance.innerText(),/^1 \/ 1/);assert.deepEqual(await pos(),origin);
    await click(cast);
    await click(picker.getByRole('button',{name:'5 ft derecha en el plano',exact:true}));
    assert.match(await picker.getByRole('status').innerText(),/ocupado/);
    assert.deepEqual(await pos(),origin);
    await click(picker.getByRole('button',{name:'5 ft arriba en el plano',exact:true}));
    await picker.waitFor({state:'detached'});
    const end=await pos();assert.ok(Math.abs(end.x-origin.x)<.001);
    assert.ok(Math.abs(end.z-origin.z+1.524)<.001);
    await menu();await open(panel);assert.match(await balance.innerText(),/^0 \/ 1/);assert.ok(await cast.isDisabled());
    const rests=frame.locator('.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});
    await open(rests);await click(rests.getByRole('button',{name:'Confirmar descanso corto'}));
    assert.match(await balance.innerText(),/^1 \/ 1/);
    await click(frame.getByRole('button',{name:'Rondas',exact:true}));
    await click(cast);
    const box=await picker.boundingBox();
    for(const [dx,dy] of [[-50,-35],[50,-35],[0,35],[-45,0],[45,0],[0,-75]]){
     if(!await picker.count())break;
     const position={x:box.width/2+dx,y:box.height/2+dy};
     if(mobile)await picker.tap({position});else await picker.click({position});
    }
    await picker.waitFor({state:'detached'});await menu();await open(panel);
    assert.match(await balance.innerText(),/^0 \/ 1/);assert.ok(await cast.isDisabled());
    const clicked=await pos();const distance=Math.hypot(clicked.x-end.x,clicked.z-end.z);
    assert.ok(distance>.1&&distance<=30*.3048+.001);
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado desde el creador hasta la escena 3D');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
