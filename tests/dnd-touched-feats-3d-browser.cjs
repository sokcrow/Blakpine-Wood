'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['touched']){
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
   const b=input('wizard',8),c=b.progression.choices;b.name='Prueba Toque feérico y sombrío';
   b.progression.advancements[4]={kind:'feat',feat:{id:'fey-touched',choices:{ability:'wis',spell:'command'}}};
   b.progression.advancements[8]={kind:'feat',feat:{id:'shadow-touched',choices:{ability:'int',spell:'inflict-wounds'}}};
   c.prepared.push(c.spellbook.find(x=>!c.prepared.includes(x)));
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
   const foe='map-creature-1',ally='map-creature-2',shadow='feat:shadow-touched',fey='feat:fey-touched';
   await place('ogre','hostile',['derecha'],5);
   await place('goblin','ally',['izquierda'],5);
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd),pass=frame.getByRole('button',{name:/Cerrar ronda/});
   const pos=()=>body.evaluate(()=>window.ForestHorrorGame.position);
   const initial=await dnd(),origin=await pos();
   assert.equal(initial.player.features.feats.find(f=>f.id==='fey-touched').bonuses.wis,1);
   assert.equal(initial.player.features.feats.find(f=>f.id==='shadow-touched').bonuses.int,1);
   const step=frame.locator('.dnd-fey-step'),pick=frame.getByRole('dialog',{name:'Destino de Paso brumoso'});
   const stepBtn=button('Paso brumoso · Elegir destino'),method=step.getByLabel('Cómo lanzar Paso brumoso',{exact:true});
   await click(button('Rondas'));await open(step);
   assert.equal(await method.inputValue(),fey+':misty-step');
   await click(stepBtn);await click(pick.getByRole('button',{name:'5 ft derecha en el plano',exact:true}));
   assert.match(await pick.getByRole('status').innerText(),/ocupado/);
   await click(pick.getByRole('button',{name:'Cancelar Paso brumoso',exact:true}));
   assert.deepEqual(await pos(),origin);
   assert.equal((await dnd()).player.features.capacityUses?.[fey+':misty-step'],undefined);
   await menu();await open(step);await click(stepBtn);
   await click(pick.getByRole('button',{name:'5 ft arriba en el plano',exact:true}));
   await pick.waitFor({state:'detached'});
   let st=await dnd();assert.ok(st.creatureTurns.bonusActionsUsed.includes('player'));
   assert.equal(st.player.features.capacityUses[fey+':misty-step'],1);
   assert.ok(Math.abs((await pos()).z-origin.z+1.524)<.01);
   await menu();await open(step);assert.ok(await stepBtn.isDisabled());
   await click(button('Exploración'));await open(step);await method.selectOption('class:slot:2');
   await click(stepBtn);await click(pick.getByRole('button',{name:'5 ft abajo en el plano',exact:true}));
   await pick.waitFor({state:'detached'});await menu();
   st=await dnd();assert.equal(st.player.features.capacityUses['class:slot:2'],1);
   assert.ok(Math.abs((await pos()).z-origin.z)<.01);
   const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(labels.magic,{exact:true})});
   const mode=magic.getByLabel('Cómo lanzar el conjuro de la dote',{exact:true});
   const setup=async(id,target='player')=>{
    await open(magic);await magic.locator('select').nth(0).selectOption(id);await magic.locator('select').nth(1).selectOption(target);
    for(const label of [labels.components,labels.confirm]){const box=magic.getByLabel(label,{exact:true});if(!await box.isChecked())await click(box);}
   };
   await setup(fey+'|command',foe);dialogQueue.push(true);await click(button(labels.cast));
   st=await dnd();assert.equal(st.lastSpell.castResource,fey+':command');
   assert.equal(st.player.features.capacityUses[fey+':misty-step'],1);
   await setup(shadow+'|invisibility');await click(button(labels.cast));
   st=await dnd();assert.equal(st.player.spellVeil.owner,'player');assert.ok(st.player.spellcasting.concentration.expires);
   assert.equal(st.lastSpell.castResource,shadow+':invisibility');
   const attack=frame.locator('.dnd-action-panel');
   await attack.locator('select').nth(1).selectOption(foe);
   await rolls([0,.9,0]);await click(attack.getByRole('button',{name:'Atacar (F)',exact:true}));
   st=await dnd();assert.ok(st.actors[foe].hp<initial.actors[foe].hp,'El 1 se superó por la ventaja de invisibilidad');
   assert.equal(st.player.spellVeil,undefined);assert.equal(st.player.spellcasting.concentration,null);
   await setup(shadow+'|inflict-wounds',foe);await rolls([.9,0,0,0]);await click(button(labels.cast));
   st=await dnd();assert.equal(st.lastSpell.castResource,shadow+':inflict-wounds');assert.equal(st.lastSpell.events[0].damage,3);
   await setup(shadow+'|invisibility');await mode.selectOption('class:slot:3');
   await click(magic.getByLabel(/Añadir .*map-creature-2/));await click(button(labels.cast));
   st=await dnd();assert.equal(st.lastSpell.castResource,'class:slot:3');
   assert.equal(st.player.spellVeil.owner,'player');assert.equal(st.actors[ally].spellVeil.owner,'player');
   await click(button('Rondas'));await click(pass);await open(panel);
   await panel.getByLabel('Ataque de la criatura del turno',{exact:true}).selectOption('action-0');
   await panel.getByLabel('Blanco del ataque de criatura',{exact:true}).selectOption('player');
   await rolls([.85,.9,0,0,0]);await click(button('Ejecutar ataque de criatura'));
   st=await dnd();assert.equal(st.lastEncounterAction.dice.length,2);assert.ok(st.lastEncounterAction.damage>0);
   assert.equal(st.player.spellcasting.concentration,null);assert.equal(st.player.spellVeil,undefined);assert.equal(st.actors[ally].spellVeil,undefined);
   await click(button('Exploración'));
   const rest=frame.locator('details.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});
   await open(rest);await click(rest.getByRole('button',{name:'Confirmar descanso corto',exact:true}));
   st=await dnd();assert.equal(st.player.features.capacityUses[shadow+':invisibility'],1);assert.equal(st.player.features.capacityUses[fey+':misty-step'],1);
   await open(rest);await click(rest.getByRole('button',{name:'Confirmar descanso largo',exact:true}));
   st=await dnd();assert.equal(st.player.features.capacityUses[fey+':misty-step'],0);assert.equal(st.player.features.capacityUses[shadow+':invisibility'],0);
   assert.equal(dialogQueue.length,0,events.join(' / '));
   console.log('Toques OK',mobile?'844x390':'1280x720');await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
