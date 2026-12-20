'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['dragon-fear','orcish-fury'].filter(x=>!process.argv[3]||x===process.argv[3])){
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
   // El DM juega a mano a las criaturas en este test: IA de combate apagada.
   await page.addInitScript(()=>{try{localStorage.setItem('fh_dnd_creature_ai_v1','0');}catch{}});
   await page.addInitScript(mobile=>{
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;Math.random=()=>window.testSceneDice?.length?window.testSceneDice.shift():random();
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const dragon=id==='dragon-fear',b=input('fighter',4);b.name='Prueba de '+id;
   b.speciesId=dragon?'dragonborn':'half-orc';b.raceChoices.languages=[];
   if(dragon)b.raceChoices.ancestry='red';
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:{ability:dragon?'cha':'con'}}};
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
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd),
    target=frame.locator('.dnd-action-panel select').nth(1);
   const attack=button('Atacar (F)');
   await target.selectOption('map-creature-1');
   if(dragon){
    const a=frame.locator('.dnd-draconic');await open(a);
    await a.getByLabel('Criaturas alcanzadas por el efecto dracónico',{exact:true}).selectOption('map-creature-1');
    await a.getByLabel('El DM confirma blancos y área',{exact:true}).check();
    await a.getByLabel('Las criaturas elegidas oyen el rugido aunque no me vean',{exact:true}).check();
    await rolls([0]);await click(button('Rugir con Miedo dracónico'));
    await a.getByRole('status').filter({hasText:'Asustada'}).waitFor();
    assert.equal((await dnd()).player.features.capacityUses['race:breath'],1);
    assert.ok(await button('Exhalar aliento dracónico').isDisabled());
    await click(button('Rondas'));
    await click(frame.getByRole('button',{name:/Cerrar ronda/}));
    await open(panel);
    assert.ok(await button('Acercar criatura del turno').isDisabled());
    assert.ok(await button('Alejar criatura del turno').isEnabled());
    await panel.getByLabel('Ataque de la criatura del turno',{exact:true}).selectOption('action-0');
    await panel.getByLabel('Blanco del ataque de criatura',{exact:true}).selectOption('player');
    await rolls([.9,0]);await click(button('Ejecutar ataque de criatura'));
    let state=await dnd();assert.deepEqual(state.lastEncounterAction.dice,[19,1]);assert.equal(state.lastEncounterAction.hit,false);
    await click(frame.getByRole('button',{name:/Cerrar ronda/}));
    await rolls([.9,0,.99]);await click(attack);
    state=await dnd();assert.equal(state.actors['map-creature-1'].dragonFear,undefined);
    assert.equal(state.lastDragonRecovery.success,true);
   }else{
    const a=frame.locator('.dnd-expedition');await open(a);await open(a.locator('details').filter({hasText:'Resolver trampa o peligro'}));
    const original=await dnd();
    await a.getByLabel('Origen del daño',{exact:true}).selectOption('other');
    await a.getByLabel('Salvación del peligro',{exact:true}).selectOption('none');
    await a.getByLabel('Daño antes de salvación y resistencias 1',{exact:true}).fill(String(original.player.hp-4));
    await a.getByLabel('El DM confirma que el peligro afecta a mi personaje',{exact:true}).check();
    await click(button('Resolver daño del peligro'));assert.equal((await dnd()).player.hp,4);
    await click(button('Rondas'));await target.selectOption('map-creature-1');
    dialogQueue.push(true);await rolls([.9,0,.5]);await click(attack);
    let state=await dnd(),after=state.actors['map-creature-1'].hp;
    const bonus=Math.floor((state.player.abilities.str-10)/2);
    assert.equal(original.actors['map-creature-1'].hp-after,1+bonus+5);
    assert.equal(state.player.features.capacityUses['feat:orcish-fury'],1);
    await click(frame.getByRole('button',{name:/Cerrar ronda/}));
    await open(panel);
    await panel.getByLabel('Ataque de la criatura del turno',{exact:true}).selectOption('action-0');
    await panel.getByLabel('Blanco del ataque de criatura',{exact:true}).selectOption('player');
    dialogQueue.push(true,true);
    await rolls([.8,0,0,.9,0]);await click(button('Ejecutar ataque de criatura'));
    state=await dnd();
    assert.equal(state.player.hp,1);assert.equal(state.player.features.capacityUses['race:relentless-endurance'],1);
    assert.ok(state.creatureTurns.reactionsUsed.includes('player'));
    assert.equal(after-state.actors['map-creature-1'].hp,1+bonus);
    assert.deepEqual(events.map(x=>x.split(':')[0]),['Furia orca','Aguante incansable','Furia orca']);
   }
   console.log((mobile?'844×390 táctil':'1280×720')+' '+id+' verificado en partida local');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
