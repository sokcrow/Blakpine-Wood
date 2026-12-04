'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['defensive-duelist','second-chance'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const prompts=[];let answers=[];
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   page.on('dialog',async d=>{
    prompts.push(d.message());const a=answers.shift();
    if(a===true)await d.accept();else await d.dismiss();
   });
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
   const b=input('fighter',3);
   b.equipmentMode=undefined;b.armorId='chain';b.shield=false;b.weaponId='rapier';
   if(id==='second-chance'){b.speciesId='halfling';b.subraceId='lightfoot';b.raceChoices.languages=[];}
   b.name='Prueba de '+id;
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    importProject(map);
    const t=FH_DND_CONTENT_TEXT,f=FH_DND_FEAT_TEXT;
    return {dex:p.abilities.dex,dex:p.abilities.dex,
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
   if(id==='second-chance')await choose(setup.ability,'dex');
   await click(next);
   await click(next);
   assert.equal(await dialog.locator('.dnd-creator-panel').getAttribute('data-step'),'5',await dialog.getByRole('alert').innerText());
   await click(next);await dialog.getByRole('button',{name:'Guardar personaje',exact:true}).waitFor();
   await click(next);
   await dialog.waitFor({state:'detached'});
   assert.equal(await page.evaluate(name=>FHDndCharacterManager.registry(localStorage).list().find(x=>x.name===name).sheet.abilities.dex,b.name),setup.dex+(id==='second-chance'?1:0));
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
   await panel.getByLabel('Criatura de D&D',{exact:true}).selectOption('ogre');
   await panel.getByLabel('Relación de la criatura',{exact:true}).selectOption('hostile');
   await click(panel.getByRole('button',{name:'Colocar criatura en el mapa'}));
   const picker=frame.getByRole('dialog',{name:'Colocar criatura del mapa'});
   await click(picker.getByRole('button',{name:'5 ft arriba en el plano',exact:true}));
   await picker.waitFor({state:'detached'});
   await menu();await open(panel);
   const action=frame.locator('.dnd-action-panel');
   const target=action.locator('select').nth(1);
   const weapons=action.locator('select').first();
   assert.match(await target.locator('option[value="map-creature-1"]').innerText(),/Hostil/);
   await target.selectOption('map-creature-1');
   await click(button('Rondas'));
   const strikes=panel.getByLabel('Ataque de la criatura del turno',{exact:true}),
    targets=panel.getByLabel('Blanco del ataque de criatura',{exact:true}),
    strike=panel.getByRole('button',{name:'Ejecutar ataque de criatura'}),result=panel.getByRole('status');
   const monsterAttack=async dice=>{
    await strikes.selectOption('action-0');await targets.selectOption('player');
    assert.ok(await strike.isEnabled());await rolls(dice);await click(strike);
   };
   assert.equal(await weapons.inputValue(),'rapier');
   const balance=frame.locator('.dnd-sheet-detail-line').filter({hasText:'Segunda oportunidad'}).first();
   const left=()=>balance.locator('strong').textContent();
   await click(waitRound);
   if(id==='defensive-duelist'){
    answers=[true];await monsterAttack([.55]); // 12 + 6: impactaría a CA 17, pero no a CA 19.
    assert.match(prompts[0],/Duelista defensivo.*\+2/);
    assert.match(await result.innerText(),/CA \+2.*Tirada: 12.*Fallo/);
    assert.equal(await body.evaluate(()=>FHDndCombatSession.canReact('player')),false);
    await click(waitRound);await click(waitRound);
    answers=[false];await monsterAttack([.55,0,0]);
    assert.match(await result.innerText(),/Tirada: 12.*Impacto: 6 PG/);
    assert.equal(await body.evaluate(()=>FHDndCombatSession.canReact('player')),true);
   }else{
    assert.match(await left(),/1 \/ 1/);
    answers=[true];await monsterAttack([.99,0]);
    assert.match(prompts[0],/Segunda oportunidad/);
    assert.match(await result.innerText(),/20 → 1.*Fallo/);
    assert.match(await left(),/0 \/ 1/);
    assert.equal(await body.evaluate(()=>FHDndCombatSession.canReact('player')),false);
    await click(waitRound);
    assert.equal(await body.evaluate(()=>FHDndCombatSession.canReact('player')),true);
    await click(waitRound);
    await monsterAttack([.85,0,0]);
    assert.equal(prompts.length,1,'recuperar reacción en la ronda siguiente no devuelve el uso especial');
    const explore=button('Exploración'),rounds=button('Rondas');
    await click(explore);assert.match(await left(),/0 \/ 1/);
    await click(rounds);assert.match(await left(),/1 \/ 1/);
    await click(waitRound);
    answers=[true];await monsterAttack([.85,0]);assert.match(await left(),/0 \/ 1/);
    await click(explore);
    const rests=frame.locator('.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});
    await open(rests);await click(rests.getByRole('button',{name:'Confirmar descanso corto'}));
    assert.match(await left(),/1 \/ 1/);
   }
   assert.equal(answers.length,0);
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado contra ataques de criatura en el mapa');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
