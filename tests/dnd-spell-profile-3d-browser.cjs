'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-zygote','--in-process-gpu','--ignore-gpu-blocklist','--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['magic-missile']){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(20000);
   const dialogQueue=[],events=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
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
   const b=input('wizard',3),c=b.progression.choices;b.name='Prueba de Nube de dagas';
   for(const key of ['spellbook','prepared'])if(!c[key].includes('magic-missile'))c[key][0]='magic-missile';
   const labels=await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    map.floors=map.floors.slice(0,1);map.units.columns=12;map.units.rows=12;map.weather={enabled:false};const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:10,h:10,blocksViewOutside:false},{...spawn,x:3,y:5}];
    map.initialGameState.player={floorId:floor.id,x:3.5*1.524,z:5.5*1.524};
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);return {magic:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,confirm:FH_DND_BESTIARY_TEXT.confirm};

   },{b,map});
   const click=el=>el.dispatchEvent('click');
   const modes=page.locator('#fhModesBtn');if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
   await click(modes);await click(page.locator('#fhModesDndLocal'));
   const start=page.locator('#play3dLandscapeStart');if(await start.isVisible())await click(start);
   const dialog=page.locator('#fh-dnd-guided-creator');
   const saved=dialog.locator('.dnd-saved-characters > summary');if(await saved.count())await click(saved);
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
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd);
   const place=async(direction)=>{
    await open(panel);await panel.getByLabel('Criatura de D&D',{exact:true}).selectOption('ogre');await panel.getByLabel('Relación de la criatura',{exact:true}).selectOption('hostile');
    await click(panel.getByRole('button',{name:'Colocar criatura en el mapa'}));const picker=frame.getByRole('dialog',{name:'Colocar criatura del mapa'});
    await click(picker.getByRole('button',{name:'5 ft '+direction+' en el plano',exact:true}));await picker.waitFor({state:'detached'});await menu();
   };
   await place('derecha');await place('arriba');
   const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(labels.magic,{exact:true})});
   await open(magic);await magic.locator('select').nth(0).selectOption('class|magic-missile');
   const shots=magic.locator('fieldset').filter({has:frame.getByText('Repartir proyectiles',{exact:true})});await shots.waitFor({state:'visible'});
   assert.match(await magic.innerText(),/Daño: 6 – 15/);
   const before=await dnd();await click(shots.getByRole('button',{name:'Cancelar lanzamiento'}));assert.deepEqual(await dnd(),before);assert.equal(await button(labels.cast).isDisabled(),true);
   const inputs=shots.locator('input[type=number]');assert.equal(await inputs.count(),3);
   await inputs.nth(1).fill('2');await inputs.nth(2).fill('1');assert.match(await shots.innerText(),/Tiros restantes: 0/);assert.equal(await button(labels.cast).isEnabled(),true);assert.deepEqual(await dnd(),before);
   for(const label of [labels.components,labels.confirm])await magic.getByLabel(label,{exact:true}).check();
   await rolls(Array(100).fill(0));await click(button(labels.cast));
   const s=await dnd();assert.equal(s.lastSpell.spellId,'magic-missile');assert.deepEqual(s.lastSpell.events.map(e=>e.targetId),['map-creature-1','map-creature-1','map-creature-2']);assert.equal(s.player.features.capacityUses['class:slot:1'],1);assert.equal(before.actors['map-creature-1'].hp-s.actors['map-creature-1'].hp,4);assert.equal(before.actors['map-creature-2'].hp-s.actors['map-creature-2'].hp,2);
   assert.equal(events.some(e=>/proteger|área alcanza|distancia/i.test(e)),false);
   assert.deepEqual(errors,[]);
   console.log('PASS: motor 3D, rangos de daño, reparto 2+1, tiros restantes, cancelación sin gasto y consumo único');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
