'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['lucky','bountiful-luck'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(20000);
   const dialogQueue=[],events=[];
   page.on('dialog',async d=>{events.push(d.message());const answer=dialogQueue.shift();if(answer===true||typeof answer==='string')await d.accept(typeof answer==='string'?answer:undefined);else await d.dismiss();});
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
   const lucky=id==='lucky',b=input('fighter',4);b.name='Prueba de '+id;
   if(!lucky){b.speciesId='halfling';b.subraceId='lightfoot';b.raceChoices.languages=[];}
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:{}}};
   const labels=await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    map.initialGameState.player={floorId:floor.id,x:3.5*1.524,z:12.5*1.524};
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);return {save:'Lanzar salvación'};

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
   if(lucky)await place('ogre','hostile',['derecha'],5);
   else{
    await place('goblin','ally',['derecha'],25);
    await place('ogre','hostile',['derecha'],30);
    await place('ogre','hostile',['izquierda'],5);
   }
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd),attack=button('Atacar (F)');
   const target=frame.locator('.dnd-action-panel select').nth(1),pass=frame.getByRole('button',{name:/Cerrar ronda/});
   await target.selectOption(lucky?'map-creature-1':'map-creature-3');await click(button('Rondas'));
   const initial=await dnd();
   const strike=async(targetId,values)=>{
    await open(panel);
    await panel.getByLabel('Ataque de la criatura del turno',{exact:true}).selectOption('action-0');
    await panel.getByLabel('Blanco del ataque de criatura',{exact:true}).selectOption(targetId);
    await rolls(values);await click(button('Ejecutar ataque de criatura'));
   };
   if(lucky){
    dialogQueue.push(true,'2');await rolls([0,.9,0]);await click(attack);
    let s=await dnd();assert.ok(s.actors['map-creature-1'].hp<initial.actors['map-creature-1'].hp);
    assert.equal(s.player.features.capacityUses['feat:lucky'],1);
    const panelTest=frame.locator('.dnd-test-panel');await open(panelTest);
    dialogQueue.push(true,'2');await rolls([0,.9]);await click(panelTest.getByRole('button',{name:labels.save,exact:true}));
    s=await dnd();assert.equal(s.player.features.capacityUses['feat:lucky'],2);
    await menu();await click(pass);
    dialogQueue.push(true,'2');await strike('player',[.99,0]);
    s=await dnd();assert.equal(s.lastEncounterAction.incomingLucky.pick,1);assert.equal(s.lastEncounterAction.roll,1);
    assert.equal(s.player.hp,initial.player.hp);assert.equal(s.player.features.capacityUses['feat:lucky'],3);
    assert.ok(!s.creatureTurns.reactionsUsed?.includes('player'));
   }else{
    await click(pass);
    dialogQueue.push(true);await strike('map-creature-2',[0,.9,0]);
    let s=await dnd();assert.ok(s.lastEncounterAction.bountiful);assert.equal(s.lastEncounterAction.roll,19);
    assert.ok(s.actors['map-creature-2'].hp<initial.actors['map-creature-2'].hp);
    assert.ok(s.creatureTurns.reactionsUsed.includes('player'));assert.ok(s.player.bountifulLock);
    await click(pass);await click(pass);await click(pass);
    await target.selectOption('map-creature-3');
    const count=events.length;await rolls([0,0]);await click(attack);
    s=await dnd();assert.equal(s.actors['map-creature-3'].hp,initial.actors['map-creature-3'].hp);
    assert.equal(events.length,count,'la suerte racial no se ofrece antes del fin del próximo turno');
    for(let i=0;i<4;i++)await click(pass);
    assert.equal((await dnd()).player.bountifulLock,undefined);
    dialogQueue.push(true);await rolls([0,.9,0]);await click(attack);
    assert.ok((await dnd()).actors['map-creature-3'].hp<initial.actors['map-creature-3'].hp);
    const chance=frame.locator('.dnd-ally-luck');await open(chance);
    await chance.getByLabel('Aliado que hace la tirada',{exact:true}).selectOption('map-creature-1');
    await chance.getByLabel('Característica o habilidad del aliado',{exact:true}).selectOption('wis');
    dialogQueue.push(true);await rolls([0,.9]);await click(button('Tirar por la criatura aliada'));
    s=await dnd();assert.equal(s.lastAllyTest.roll,19);assert.equal(s.lastAllyTest.bountiful,true);
   }
   console.log((mobile?'844×390 táctil':'1280×720')+' '+id+' verificado en partida local');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
