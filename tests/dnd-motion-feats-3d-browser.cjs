'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['mobile','charger'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(20000);
   const dialogQueue=[],events=[];
   page.on('dialog',async d=>{events.push(d.message());const answer=dialogQueue.shift();if(answer===true)await d.accept();else await d.dismiss();});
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
   const mobileFeat=id==='mobile',b=input('fighter',4);b.name='Prueba de '+id;
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:{}}};
   await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    map.initialGameState.player={floorId:floor.id,x:3.5*1.524,z:12.5*1.524};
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
   await place('ogre','hostile',['derecha'],mobileFeat?5:25);
   if(mobileFeat)await place('ogre','hostile',['arriba'],5);
   const box=frame.locator('.dnd-tactical-movement');await open(box);
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd);
   const pos=()=>body.evaluate(()=>window.ForestHorrorGame.position);
   const target=frame.locator('.dnd-action-panel select').nth(1),pass=frame.getByRole('button',{name:/Cerrar ronda/});
   await target.selectOption('map-creature-1');await click(button('Rondas'));
   const before=await dnd();
   if(mobileFeat){
    assert.equal(before.player.speedFt,40);
    await rolls([0,0]);await click(button('Atacar (F)'));
    assert.equal((await dnd()).actors['map-creature-1'].hp,before.actors['map-creature-1'].hp);
    assert.deepEqual((await dnd()).creatureTurns.mobileProtected,['map-creature-1']);
    const from=await pos();
    dialogQueue.push(true);await rolls([.9,0,0]);await click(button('Caminar hasta 5 ft: izquierda'));
    const after=await dnd(),to=await pos();
    assert.ok(Math.abs((from.x-to.x)/.3048-5)<1e-5);
    assert.deepEqual(after.creatureTurns.reactionsUsed,['map-creature-2']);
    assert.ok(after.player.hp<before.player.hp);
    assert.equal(events.filter(x=>/Ataque de oportunidad/.test(x)).length,1);
    await click(pass);await click(pass);await click(pass);
    await click(button('Marcar o quitar terreno difícil en mi casilla'));
    await click(button('Caminar hasta 5 ft: izquierda'));
    await box.getByText(/Movimiento: [67]\..*de 40 ft gastados/).waitFor();
    await click(button('Correr (acción)'));
    await box.getByText(/Movimiento: 5 de 80 ft gastados/).waitFor();
    assert.ok((await dnd()).creatureTurns.tacticalMovement.roughFeet>0);
   }else{
    const hit=button('Atacar de Cargador (acción adicional)'),shove=button('Empujar 10 ft con Cargador (acción adicional)');
    assert.ok(await hit.isDisabled());
    await click(button('Correr (acción)'));
    for(let i=0;i<4;i++)await click(button('Caminar hasta 5 ft: derecha'));
    assert.ok((await dnd()).creatureTurns.tacticalMovement.straight>19.9);
    const ogre=before.actors['map-creature-1'];
    await rolls([.9,0]);await click(hit);
    const after=await dnd(),str=Math.floor((after.player.abilities.str-10)/2);
    assert.equal(ogre.hp-after.actors['map-creature-1'].hp,1+str+5);
    assert.ok(after.creatureTurns.bonusActionsUsed.includes('player'));assert.ok(await hit.isDisabled());
    await click(pass);await click(pass);
    await click(button('Correr (acción)'));
    await click(button('Caminar hasta 5 ft: izquierda'));await click(button('Caminar hasta 5 ft: izquierda'));
    await click(button('Caminar hasta 5 ft: derecha'));
    assert.ok(await shove.isDisabled(),'tras invertir la dirección sólo contó el último tramo de 5 ft');
    await click(button('Caminar hasta 5 ft: derecha'));
    const start=(await dnd()).actors['map-creature-1'].mapParticipant.position;
    await rolls([.99,0]);await click(shove);
    await box.getByRole('status').filter({hasText:'Empujaste 10 ft sin provocar oportunidad.'}).waitFor();
    const end=(await dnd()).actors['map-creature-1'].mapParticipant.position;
    assert.ok(Math.abs((end.x-start.x)/.3048-10)<1e-5);
   }
   console.log((mobile?'844×390 táctil':'1280×720')+' '+id+' verificado en partida local');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
