'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['initiate-magic']){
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
   const b=input('wizard',8),c=b.progression.choices;b.name='Prueba de las dotes iniciadas';
   b.progression.advancements[4]={kind:'feat',feat:{id:'magic-initiate',choices:{magicClass:'cleric',cantrips:['sacred-flame','thaumaturgy'],spell:'cure-wounds'}}};
   b.progression.advancements[8]={kind:'feat',feat:{id:'artificer-initiate',choices:{tool:'cooks',cantrip:'fire-bolt',spell:'cure-wounds'}}};
   if(!c.spellbook.includes('fireball'))c.spellbook[c.spellbook.length-1]='fireball';
   if(!c.prepared.includes('fireball'))c.prepared[c.prepared.length-1]='fireball';
   const labels=await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    map.initialGameState.player={floorId:floor.id,x:3.5*1.524,z:12.5*1.524};
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);return {magic:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,confirm:FH_DND_BESTIARY_TEXT.confirm};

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
   const foe='map-creature-1',arc='feat:artificer-initiate',init='feat:magic-initiate';
   await place('ogre','hostile',['derecha'],5);
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd),pass=frame.getByRole('button',{name:/Cerrar ronda/});
   await click(button('Rondas'));await click(pass);await open(panel);
   const starting=await dnd();
   await panel.getByLabel('Ataque de la criatura del turno',{exact:true}).selectOption('action-0');
   await panel.getByLabel('Blanco del ataque de criatura',{exact:true}).selectOption('player');
   await rolls([.90,.75,.75]);await click(button('Ejecutar ataque de criatura'));
   const wounded=await dnd();assert.ok(wounded.player.hp<starting.player.hp);
   await click(button('Exploración'));
   const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(labels.magic,{exact:true})});
   const method=magic.getByLabel('Cómo lanzar el conjuro de la dote',{exact:true});
   const setup=async(id,target='player')=>{
    await open(magic);
    await magic.locator('select').nth(0).selectOption(id);
    await magic.locator('select').nth(1).selectOption(target);
    for(const label of [labels.components,labels.confirm]){
     const box=magic.getByLabel(label,{exact:true});if(!await box.isChecked())await click(box);
    }
   };
   const run=async(values=[])=>{await rolls(values);await click(button(labels.cast));};
   await setup(init+'|cure-wounds');
   assert.deepEqual(await method.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value)),['free']);
   await run([0]);
   let s=await dnd();assert.equal(s.lastSpell.castResource,init+':cure-wounds');
   assert.ok(s.player.hp>wounded.player.hp);
   await setup(init+'|cure-wounds');
   assert.ok(await button(labels.cast).isDisabled());
   await setup(arc+'|cure-wounds');assert.ok((await method.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value))).includes('class:slot:2'));
   await method.selectOption('free');await run([0]);
   s=await dnd();assert.equal(s.lastSpell.castResource,arc+':cure-wounds');
   await setup(arc+'|cure-wounds');await method.selectOption('class:slot:2');await run([0,0]);
   s=await dnd();assert.equal(s.lastSpell.castResource,'class:slot:2');
   assert.equal(s.player.features.capacityUses['class:slot:2'],1);
   await setup('class|fireball',foe);
   const focus=magic.getByLabel('El DM confirma que tengo los útiles elegidos en la mano',{exact:true});
   assert.match(await magic.getByText(/^Foco de INT:/).innerText(),/cocinero/i);
   await click(focus);await run([0,...Array(8).fill(0)]);
   s=await dnd();assert.equal(s.lastSpell?.focusTool,'cooks',JSON.stringify(s.lastSpell));
   assert.equal(s.lastSpell.events[0].targetId,foe);assert.equal(s.lastSpell.events[0].damage,8);
   assert.equal(s.player.features.capacityUses['class:slot:3'],1);
   assert.ok(s.player.tools.includes('cooks'));assert.ok(!s.player.inventory.items.some(i=>i.id==='cooks'||i.id==='cooks-kit'));
   await setup(init+'|sacred-flame',foe);assert.equal(await method.inputValue(),'cantrip');await run([0,0,0]);
   s=await dnd();assert.equal(s.lastSpell?.spellId,'sacred-flame');
   await setup(arc+'|fire-bolt',foe);await run([.96,.91,0,0]);
   s=await dnd();assert.equal(s.lastSpell?.spellId,'fire-bolt');
   await setup(init+'|thaumaturgy');dialogQueue.push(true);await run();
   s=await dnd();assert.equal(s.lastSpell?.spellId,'thaumaturgy');assert.equal(s.lastSpell.manual,true);
   const rest=frame.locator('details.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});
   await open(rest);await click(rest.getByRole('button',{name:'Confirmar descanso corto',exact:true}));
   s=await dnd();assert.equal(s.player.features.capacityUses[init+':cure-wounds'],1);assert.equal(s.player.features.capacityUses[arc+':cure-wounds'],1);
   await open(rest);await click(rest.getByRole('button',{name:'Confirmar descanso largo',exact:true}));
   s=await dnd();assert.equal(s.player.features.capacityUses[init+':cure-wounds'],0);assert.equal(s.player.features.capacityUses[arc+':cure-wounds'],0);
   await setup(init+'|cure-wounds');assert.equal(await method.inputValue(),'free');
   await setup(arc+'|cure-wounds');assert.equal(await method.inputValue(),'free');
   assert.equal(dialogQueue.length,0,events.join(' / '));
   console.log('Iniciados OK',mobile?'844x390':'1280x720');await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
