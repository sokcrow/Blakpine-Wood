'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['flames-phlegethos','fade-away'].filter(x=>!process.argv[3]||x===process.argv[3])){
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
   const fire=id==='flames-phlegethos',b=input(fire?'wizard':'fighter',4);b.name='Prueba de '+id;
   b.speciesId=fire?'tiefling':'gnome';b.raceChoices.languages=[];
   if(!fire)b.subraceId='forest';
   if(fire){const q=b.progression.choices;if(!q.cantrips.includes('fire-bolt'))q.cantrips[0]='fire-bolt';q.prepared.push(q.spellbook.find(x=>!q.prepared.includes(x)));}
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:{ability:fire?'int':'dex'}}};
   const setup=await page.evaluate(({b,map})=>{
    // Observador de prueba de la escena real: sólo expone lecturas de variables
    // del cierre del motor, sin modificar luz, materiales ni estado de juego.
    const adapter=window.FHMultimodeSaveHook;
    window.FHMultimodeSaveHook={...adapter,patch(...args){
     const html=adapter.patch(...args),anchor='window.ForestHorrorGame={source:';
     if(html.split(anchor).length!==2)throw Error('Falta el límite del observador visual');
     return html.replace(anchor,'window.__readDndVisuals=()=>({sight:sightParameters(),lamp:roomDynamicLights.at(-1).distance,opacity:heroMaterial.opacity});\n'+anchor);
    }};
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    map.initialGameState.player={floorId:floor.id,x:3*1.524,z:12*1.524};
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);
    const t=FH_DND_BESTIARY_TEXT;
    return {magic:t.spell,cast:t.cast,components:t.components,confirm:t.confirm};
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
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd);
   const attack=button('Atacar (F)'),target=frame.locator('.dnd-action-panel select').nth(1);
   const pass=frame.getByRole('button',{name:/Cerrar ronda/});
   await target.selectOption('map-creature-1');
   await click(button('Rondas'));
   const monsterAttack=async values=>{
    await open(panel);
    await panel.getByLabel('Ataque de la criatura del turno',{exact:true}).selectOption('action-0');
    await panel.getByLabel('Blanco del ataque de criatura',{exact:true}).selectOption('player');
    await rolls(values);await click(button('Ejecutar ataque de criatura'));
   };
   const before=await dnd();
   if(fire){
    const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(setup.magic,{exact:true})});
    await open(magic);
    await magic.locator('select').nth(0).selectOption('class|fire-bolt');
    await magic.locator('select').nth(1).selectOption('map-creature-1');
    await magic.getByLabel(setup.components,{exact:true}).check();
    await magic.getByLabel(setup.confirm,{exact:true}).check();
    await magic.getByLabel('Encender Llamas de Phlegethos al lanzar',{exact:true}).check();
    dialogQueue.push(true);
    await rolls([.9,.9,0,.6]);await click(magic.getByRole('button',{name:setup.cast,exact:true}));
    let s=await dnd();assert.equal(s.lastSpell.flamesRerolls,1);assert.equal(s.lastSpell.events[0].damage,7);
    assert.ok(s.player.phlegethos);
    const lit=await body.evaluate(()=>[30,31,60,61].map(n=>FHDndCombat.lightAt(window.ForestHorrorGame.gameState.dnd.player,n)));
    assert.deepEqual(lit,['bright','dim','dim','none']);
    assert.deepEqual(await body.evaluate(()=>{const p=window.__readDndVisuals().sight;return [p.base,p.dim];}),[9.144,18.288]);
    await frame.locator('body').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await body.evaluate(()=>window.__readDndVisuals().lamp),18.288);
    await pass.scrollIntoViewIfNeeded();await click(pass);
    await monsterAttack([.9,0,0,.99]);
    s=await dnd();assert.equal(s.lastEncounterAction.phlegethos.damage,4);
    assert.equal(before.actors['map-creature-1'].hp-s.actors['map-creature-1'].hp,11);
    await click(pass);assert.ok((await dnd()).player.phlegethos);
    await click(pass);assert.equal((await dnd()).player.phlegethos,undefined);
    assert.equal(await body.evaluate(()=>window.__readDndVisuals().sight.phlegethosRange||null),null);
    assert.deepEqual(events.map(x=>x.split(':')[0]),['Llamas de Phlegethos']);
   }else{
    await click(pass);
    dialogQueue.push(true);
    await monsterAttack([.9,0,0]);
    let s=await dnd();assert.ok(s.player.fadeAway);
    assert.equal(s.player.features.capacityUses['feat:fade-away'],1);
    assert.ok(s.creatureTurns.reactionsUsed.includes('player'));
    await frame.getByText(/Invisible \(Desvanecerse\)/).waitFor();
    await frame.locator('body').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await body.evaluate(()=>window.__readDndVisuals().opacity),.43);
    await click(pass);
    assert.ok((await dnd()).player.fadeAway);
    await rolls([0,.9,0]);await click(attack);
    s=await dnd();assert.ok(s.actors['map-creature-1'].hp<before.actors['map-creature-1'].hp);
    assert.equal(s.player.fadeAway,undefined);
    assert.deepEqual(events.map(x=>x.split(':')[0]),['Desvanecerse']);
   }
   console.log((mobile?'844×390 táctil':'1280×720')+' '+id+' verificado en partida local');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
