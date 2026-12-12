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
   const dialogQueue=[],events=[];page.on('pageerror',e=>console.error('PAGE',e.message));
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

   await place('ogre','hostile',['derecha'],5);
   await place('ogre','ally',['arriba'],5);
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd);
   const before=await dnd();
   const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(labels.magic,{exact:true})});
   await open(magic);await magic.locator('select').nth(0).selectOption('class|fireball');
   for(const label of [labels.components,labels.confirm])await magic.getByLabel(label,{exact:true}).check();
   await click(button(labels.cast));
   const picker=frame.getByRole('dialog',{name:'Área del conjuro',exact:true});
   await picker.waitFor();
   assert.deepEqual(await dnd(),before,'Abrir la selección no consume recursos');
   await click(picker.getByRole('button',{name:'Cancelar lanzamiento'}));
   assert.deepEqual(await dnd(),before,'Cancelar no consume recursos');
   await menu();await open(magic);await click(button(labels.cast));await picker.waitFor();
   // Punto proyectado desde el mapa; la prueba sigue el mismo selector que el jugador.
   const view=page.frames().find(f=>f.url().startsWith('about:srcdoc'))||page.frames().find(f=>f!==page.mainFrame());
   const center=await view.evaluate(()=>{
    const canvas=document.querySelector('canvas'),r=canvas.getBoundingClientRect();return {x:r.left+r.width*.60,y:r.top+r.height*.65};
   });
   await picker.click({position:{x:center.x,y:center.y}});
   const confirm=picker.getByRole('button',{name:'Confirmar lanzamiento'});
   await confirm.waitFor();assert.ok(await confirm.isEnabled(),await picker.innerText());
   const wire=await view.evaluate(()=>document.querySelector('canvas').toDataURL().length);assert.ok(wire>1000);
   await rolls(Array(50).fill(0));await click(confirm);await picker.waitFor({state:'detached'});
   const after=await dnd();assert.equal(after.lastSpell.spellId,'fireball');assert.ok(after.lastSpell.area);assert.ok(after.lastSpell.events.length>=2);
   assert.ok(after.lastSpell.events.some(e=>e.targetId==='player'));
   assert.ok(after.lastSpell.events.some(e=>e.targetId==='map-creature-1'));
   assert.equal(after.player.features.capacityUses['class:slot:3'],1);
   console.log('PASS: mapa 3D, selección de área, cancelación sin gasto, aliados/enemigos/lanzador, confirmación y daño automático');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
