'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-zygote','--in-process-gpu','--ignore-gpu-blocklist','--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['cloud-of-daggers']){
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
   if(!c.spellbook.includes('cloud-of-daggers'))c.spellbook[c.spellbook.length-1]='cloud-of-daggers';
   if(!c.prepared.includes('cloud-of-daggers'))c.prepared[c.prepared.length-1]='cloud-of-daggers';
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
   const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(labels.magic,{exact:true})});
   await open(magic);await magic.locator('select').nth(0).selectOption('class|cloud-of-daggers');
   for(const label of [labels.components,labels.confirm])await magic.getByLabel(label,{exact:true}).check();
   const before=await dnd();await click(button(labels.cast));
   const picker=frame.getByRole('dialog',{name:'Área del conjuro',exact:true});await picker.waitFor();
   await click(picker.getByRole('button',{name:'Cancelar lanzamiento'}));assert.deepEqual(await dnd(),before);
   await menu();await open(magic);await click(button(labels.cast));await picker.waitFor();
   const view=page.frames().find(f=>f!==page.mainFrame());
   const bounds=await view.evaluate(()=>{const r=document.querySelector('canvas').getBoundingClientRect();return {width:r.width,height:r.height};});
   await picker.dispatchEvent('click',{clientX:bounds.width/2,clientY:bounds.height*.55});
   const confirm=picker.getByRole('button',{name:'Confirmar lanzamiento'});assert.equal(await confirm.isEnabled(),true,await picker.innerText());
   await rolls(Array(100).fill(0));await click(confirm);await picker.waitFor({state:'detached'});
   let s=await dnd();assert.equal(s.spellZones?.length,1,JSON.stringify({events,errors,lastSpell:s.lastSpell,now:s.player.spellcasting}));assert.equal(s.spellZones[0].spellId,'cloud-of-daggers');assert.equal(s.lastSpell.events.length,0);assert.equal(s.player.features.capacityUses['class:slot:2'],1);
   await view.evaluate(()=>FHDndCombatSession.tick());
   await menu();await frame.getByRole('button',{name:'Terminar concentración',exact:true}).waitFor();
   await click(frame.getByRole('button',{name:'Terminar concentración',exact:true}));s=await dnd();assert.equal(s.spellZones,undefined);assert.equal(s.player.spellcasting.concentration,null);
   assert.equal(events.some(e=>/proteger|área alcanza|distancia/i.test(e)),false);
   assert.deepEqual(errors,[]);
   console.log('PASS: Nube de dagas, lanzamiento normal en motor 3D, área persistente, cancelación sin gasto y fin de concentración');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
