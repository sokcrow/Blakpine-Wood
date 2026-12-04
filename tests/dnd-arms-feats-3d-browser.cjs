'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['dual-wielder','crossbow-expert'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(20000);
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
   const xbow=id==='crossbow-expert',b=input('fighter',5);b.name='Prueba de '+id;
   b.weaponId=xbow?'handCrossbow':'battleaxe';b.shield=false;
   b.equipmentChoices.weapons={option:'two-martial',picks:[b.weaponId,'longsword']};
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:{}}};
   await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    map.initialGameState.player={floorId:floor.id,x:3*1.524,z:12*1.524};
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);
   },{b,map});
   const click=el=>mobile?el.tap():el.click();
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await click(start);
   const dialog=page.locator('#fh-dnd-guided-creator');
   await click(dialog.locator('.dnd-saved-characters > summary'));
   await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
   await dialog.waitFor({state:'detached'});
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
   const panel=frame.locator('.dnd-map-participants');
   const place=async(species,relation,choices,feet)=>{
    await open(panel);
    await panel.getByLabel('Criatura de D&D',{exact:true}).selectOption(species);
    await panel.getByLabel('Relación de la criatura',{exact:true}).selectOption(relation);
    await click(panel.getByRole('button',{name:'Colocar criatura en el mapa'}));
    const picker=frame.getByRole('dialog',{name:'Colocar criatura del mapa'});
    for(const dir of choices){
     await click(picker.getByRole('button',{name:feet+' ft '+dir+' en el plano',exact:true}));
     if(!await picker.count())break;
    }
    await picker.waitFor({state:'detached'});await menu();await open(panel);
   };
   await place('ogre','hostile',['derecha'],5);
   const panelArms=frame.locator('.dnd-arms');await open(panelArms);
   const off=panelArms.getByLabel('Elige arma para mano secundaria',{exact:true}),
    main=panelArms.getByLabel('Elige arma para mano principal',{exact:true}),attack=button('Atacar (F)'),
    target=frame.locator('.dnd-action-panel select').nth(1);
   await target.selectOption('map-creature-1');
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd),ac=()=>body.evaluate(()=>FHDndSheet.overview(window.ForestHorrorGame.gameState.dnd.player).armorClass);
   const bolts=s=>s.player.inventory.items.find(x=>x.id==='crossbow-bolt')?.quantity||0;
   const before=await dnd(),hp=before.actors['map-creature-1'].hp,initialCA=await ac();
   if(xbow){
    await off.selectOption('longsword');
    await click(button('Desenfundar mano secundaria'));
    assert.ok(await attack.isDisabled(),'la otra mano ocupada impide disparar');
    await click(button('Guardar mano secundaria'));
    await click(button('Rondas'));
    const bonus=button('Disparar ballesta de mano (acción adicional)');
    assert.ok(!await bonus.isVisible(),'sin acción Atacar no hay disparo adicional');
    await rolls([.9,0]);await click(attack);
    let d=await dnd();assert.ok(d.actors['map-creature-1'].hp<hp,'la cercanía no convierte el 19 en un 1');
    assert.equal(bolts(d),bolts(before)-1);
    assert.ok(await attack.isEnabled(),'Carga no bloquea el segundo ataque de la misma acción');
    await rolls([.9,0]);await click(attack);
    d=await dnd();assert.equal(bolts(d),bolts(before)-2);assert.equal(d.creatureTurns.weaponAttackCount,2);
    assert.ok(await attack.isDisabled(),'no se concede un tercer ataque principal');
    await rolls([.9,0]);await click(bonus);
    d=await dnd();assert.equal(bolts(d),bolts(before)-3);assert.ok(d.creatureTurns.bonusActionsUsed.includes('player'));
    assert.ok(!await bonus.isVisible());
   }else{
    await click(button('Guardar mano principal'));
    assert.equal(await ac(),initialCA);
    await main.selectOption('battleaxe');await off.selectOption('longsword');
    await click(button('Rondas'));
    await click(button('Desenfundar las dos armas'));
    assert.equal(await ac(),initialCA+1);const d=await dnd();
    assert.deepEqual(d.player.hands,['battleaxe','longsword']);assert.equal(d.creatureTurns.weaponInteraction,true);
    const bonus=button('Atacar con la otra arma (acción adicional)');
    assert.ok(!await bonus.isVisible());
    await rolls([.9,0]);await click(attack);
    const left=(await dnd()).actors['map-creature-1'].hp;assert.ok(left<hp);
    await rolls([.9,0]);await click(bonus);
    const done=await dnd();assert.equal(done.actors['map-creature-1'].hp,left-1);
    assert.ok(done.creatureTurns.bonusActionsUsed.includes('player'));assert.ok(!await bonus.isVisible());
    await click(button('Guardar las dos armas'));
    await panelArms.getByRole('status').filter({hasText:/No puedes hacer ese cambio/}).waitFor();
    assert.equal(await ac(),initialCA+1);
   }
   console.log((mobile?'844×390 táctil':'1280×720')+' '+id+' verificado en partida local');await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
