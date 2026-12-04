'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['wood-ritual']){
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
   const b=input('fighter',8,'champion');b.name='Prueba ritual y magia de elfos';
   b.speciesId='elf';b.subraceId='wood';b.shield=false;b.raceChoices.languages=[];b.raceSkillReplacements=['arcana'];
   [b.abilities.wis,b.abilities.con]=[b.abilities.con,b.abilities.wis];
   b.progression.advancements[4]={kind:'feat',feat:{id:'ritual-caster',choices:{magicClass:'wizard',rituals:['alarm','detect-magic']}}};
   b.progression.advancements[8]={kind:'feat',feat:{id:'wood-elf-magic',choices:{cantrip:'poison-spray'}}};
   const labels=await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    p.inventory.coins={cp:0,sp:0,ep:0,gp:100,pp:0};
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
   const ally='map-creature-1',foe='map-creature-2',book='feat:ritual-caster',wood='feat:wood-elf-magic';
   await place('goblin','ally',['derecha'],25);
   await place('ogre','hostile',['izquierda'],5);
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd);
   const minute=()=>body.evaluate(()=>FHDndTime.minute());
   const initial=await dnd(),startMinute=await minute();
   assert.equal(initial.player.inventory.coins.gp,100);
   const rituals=frame.locator('.dnd-ritual-book');await open(rituals);
   const pick=rituals.getByLabel('Ritual de fuente escrita',{exact:true});
   await pick.selectOption('comprehend-languages');
   assert.ok(await button('Copiar ritual al libro').isDisabled());
   await click(rituals.getByLabel('El DM confirma una fuente escrita y tiempo para copiar',{exact:true}));await click(button('Copiar ritual al libro'));
   let st=await dnd();
   assert.equal(st.player.inventory.coins.gp,50);assert.deepEqual(st.player.ritualCopies,['comprehend-languages']);
   assert.ok(Math.abs((await minute())-startMinute-120)<.01);
   const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(labels.magic,{exact:true})});
   const setup=async(id,target='player')=>{
    await open(magic);await magic.locator('select').nth(0).selectOption(id);await magic.locator('select').nth(1).selectOption(target);
    for(const label of [labels.components,labels.confirm]){const box=magic.getByLabel(label,{exact:true});if(!await box.isChecked())await click(box);}
   };
   await setup(book+'|comprehend-languages');const before=await minute();
   dialogQueue.push(true);await click(button(labels.cast));
   st=await dnd();assert.equal(st.lastSpell.spellId,'comprehend-languages');assert.equal(st.lastSpell.ritual,true);
   assert.ok(Math.abs((await minute())-before-10.1)<.01);
   assert.ok(!st.player.features.capacityUses);
   await setup(wood+'|longstrider');await click(button(labels.cast));
   st=await dnd();assert.equal(st.lastSpell.castResource,wood+':longstrider');assert.ok(st.player.longstride);
   await click(button('Rondas'));
   const movement=frame.locator('.dnd-tactical-movement');await open(movement);
   await click(button('Caminar hasta 5 ft: arriba'));
   st=await dnd();assert.ok(Math.abs(st.creatureTurns.tacticalMovement.feet-5)<.01);
   assert.match(await movement.innerText(),/5 de 45 ft gastados/);
   await click(button('Exploración'));
   const hp=st.actors[foe].hp;
   await setup(wood+'|poison-spray',foe);await rolls([0,0,0]);await click(button(labels.cast));
   st=await dnd();assert.equal(st.lastSpell.spellId,'poison-spray');assert.ok(st.actors[foe].hp<hp);
   await setup(wood+'|pass-without-trace');
   await click(magic.getByLabel(/Añadir .*map-creature-1/));await click(button(labels.cast));
   st=await dnd();assert.deepEqual(st.player.spellcasting.concentration.targets,['player',ally]);
   assert.equal(st.lastSpell.castResource,wood+':pass-without-trace');
   const group=frame.locator('.dnd-trace-group');await open(group);await click(group.getByLabel(/Goblin.*map-creature-1/i));
   await rolls([.45,.45,.45]);await click(button('Tirar Sigilo del grupo'));
   const found=await group.getByRole('status').innerText();assert.equal((found.match(/\(\+10\)/g)||[]).length,2,found);
   await click(button('Avanzar 1 h (descanso)'));
   st=await dnd();assert.ok(!st.player.longstride);assert.equal(st.player.spellcasting.concentration,null);
   await rolls([.45,.45,.45]);await click(button('Tirar Sigilo del grupo'));
   assert.doesNotMatch(await group.getByRole('status').innerText(),/\+10/);
   const rest=frame.locator('details.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});
   await open(rest);await click(rest.getByRole('button',{name:'Confirmar descanso largo',exact:true}));
   st=await dnd();assert.equal(st.player.features.capacityUses[wood+':longstrider'],0);assert.equal(st.player.features.capacityUses[wood+':pass-without-trace'],0);
   assert.deepEqual(st.player.ritualCopies,['comprehend-languages']);
   assert.equal(dialogQueue.length,0,events.join(' / '));
   console.log('Bosque y ritual OK',mobile?'844x390':'1280x720');await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
