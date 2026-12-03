'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['dwarven-fortitude','squat-nimbleness'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   let accept=false,prompts=0;
   page.on('dialog',async dialog=>{if(dialog.message().includes('Fortaleza enana'))prompts++;await (accept?dialog.accept():dialog.dismiss());});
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
   b.raceChoices.languages=[];
   if(id==='dwarven-fortitude'){b.speciesId='dwarf';b.subraceId='mountain';b.raceChoices.tools=['smiths'];}
   else{b.speciesId='halfling';b.subraceId='lightfoot';b.skills=['animalHandling','history'];}
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    if(id==='dwarven-fortitude')p.hp-=10;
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
   await choose(setup.ability,id==='dwarven-fortitude'?'con':'dex');
   await click(next);
   if(id==='squat-nimbleness')await choose(setup.skill,'acrobatics');
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);await dialog.waitFor({state:'detached'});
   const scores=await page.evaluate(()=>FHDndCharacterManager.registry(localStorage).current().sheet.abilities);
   assert.equal(scores.dex,setup.dex+(id==='squat-nimbleness'?1:0));
   assert.equal(scores.con,setup.con+(id==='dwarven-fortitude'?1:0));
   await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});
   let frame=page.frameLocator('#play3dFrame');
   const menu=async()=>{
    const status=frame.getByRole('tab',{name:'Estado',exact:true});
    if(!await status.isVisible())await click(frame.locator('#fhMenuToggle'));
    if((await status.getAttribute('aria-selected'))!=='true')await click(status);
   };
   const open=async(panel)=>{if((await panel.getAttribute('open'))===null)await click(panel.locator('summary').first());};
   await menu();
   const p=await page.evaluate(()=>FHDndCharacterManager.registry(localStorage).current().sheet);
   const body=frame.locator('body');
   const rolls=values=>body.evaluate((_,v)=>{window.testSceneDice=v;},values);
   const button=name=>frame.getByRole('button',{name,exact:true});
   const waitRound=frame.getByRole('button',{name:/Cerrar ronda/});
   await click(button('Rondas'));
   if(id==='dwarven-fortitude'){
    const hit=frame.locator('.dnd-sheet-vitals .dnd-stat-card').filter({has:frame.getByText('PG',{exact:true})}).locator('.dnd-stat-value');
    const dodge=button('Esquivar');
    assert.equal(p.hp,p.maxHp-10);
    await click(dodge);
    assert.equal(prompts,1);assert.equal(await dodge.isDisabled(),true);
    assert.equal(await hit.innerText(),p.hp+'/'+p.maxHp);
    assert.equal(await frame.getByText('Esquivando hasta tu próximo turno',{exact:true}).isVisible(),true);
    await click(waitRound);
    assert.equal(await frame.getByText('Esquivando hasta tu próximo turno',{exact:true}).isVisible(),false);
    accept=true;await rolls([.21]);await click(dodge);
    assert.equal(prompts,2);assert.equal(await dodge.isDisabled(),true);
    assert.equal(await hit.innerText(),(p.hp+6)+'/'+p.maxHp);
    await click(button('Exploración'));
    const rests=frame.locator('.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});
    await open(rests);await click(rests.getByRole('button',{name:'Confirmar descanso corto'}));
    assert.match(await rests.innerText(),/3 \/ 4 dados de golpe/);
   }else{
    assert.equal(p.speedFt,30);assert.ok(p.skillProficiencies.includes('acrobatics'));
    const panel=frame.locator('.dnd-grapple');await open(panel);
    const check=panel.getByRole('button',{name:'Zafarse del agarre'});
    assert.ok(await check.isDisabled());
    const canMove=()=>body.evaluate(()=>FHDndCombatSession.canMove());
    const hit=frame.locator('.dnd-sheet-vitals .dnd-stat-card').filter({has:frame.getByText('Movimiento',{exact:true})}).locator('.dnd-stat-value');
    assert.match(await hit.innerText(),/^30 /);
    await click(panel.getByRole('button',{name:'El DM confirma el agarre'}));
    assert.equal(await canMove(),false);assert.match(await hit.innerText(),/^0 /);
    await panel.getByLabel('Habilidad para zafarse').selectOption('acrobatics');
    await panel.getByLabel('Total de Atletismo del rival').fill('15');
    await rolls([.15,.45]);await click(check);
    assert.match(await panel.getByRole('status').innerText(),/Acrobacias: 4\/10 → 10 \+ 5 = 15 contra 15. Empate: sigues agarrado/);
    assert.equal(await canMove(),false);assert.ok(await check.isDisabled());
    assert.ok(await button('Esquivar').isDisabled());
    await click(waitRound);
    await panel.getByLabel('Habilidad para zafarse').selectOption('athletics');
    await rolls([.15,.75]);await click(check);
    assert.match(await panel.getByRole('status').innerText(),/Atletismo: 4\/16 → 16 \+ 4 = 20 contra 15. Te zafaste/);
    assert.equal(await canMove(),true);assert.match(await hit.innerText(),/^30 /);
    assert.ok(await button('Esquivar').isDisabled());
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado desde el creador hasta la escena 3D');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
