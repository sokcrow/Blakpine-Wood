'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const S=require('../juego/rules/dnd/fh-dnd-sheet.js');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-zygote','--in-process-gpu','--ignore-gpu-blocklist','--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['information-storage']){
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
   const character=S.createCharacter({name:'Prueba de información',classId:'wizard',level:17,abilities:{str:10,dex:12,con:14,int:18,wis:10,cha:10},hp:80,armorClass:12,hitDice:{sides:6,total:17,available:17},attacks:[{id:'staff',name:'Bastón',ability:'str',proficient:true,damageDie:6,damageCount:1,damageType:'bludgeoning',rangeFt:5}],spellcasting:{slots:{1:4,2:3,3:3,4:3,5:2,6:1,7:1,8:1,9:1},recovery:'long-rest',spells:['detect-thoughts','modify-memory','encode-thoughts'].map(id=>({id,ability:'int',dc:18,attackBonus:10}))}});
   const labels=await page.evaluate(({character,map})=>{
    const p=character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    map.floors=map.floors.slice(0,1);map.units.columns=12;map.units.rows=12;map.weather={enabled:false};const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:10,h:10,blocksViewOutside:false},{...spawn,x:3,y:5}];
    map.initialGameState.player={floorId:floor.id,x:3.5*1.524,z:5.5*1.524};
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);return {magic:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,confirm:FH_DND_BESTIARY_TEXT.confirm};

   },{character,map});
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
   await place('derecha');
   const magic=frame.locator('.dnd-scene-magic');await open(magic);
   const sceneLabels=await body.evaluate(()=>({cast:FH_DND_SPELL_TEXT.controlCast,spell:FH_DND_SPELL_TEXT.controlSpell,task:FH_DND_SPELL_TEXT.taskControl}));
   await magic.getByLabel(sceneLabels.spell,{exact:true}).selectOption('class|detect-thoughts');
   await magic.getByLabel('Participante o blanco',{exact:true}).selectOption('map-creature-1');
   await magic.getByLabel('Confirmo los componentes requeridos',{exact:true}).check();
   const before=await dnd();dialogQueue.push('Piensa en la puerta',true);await rolls(Array(100).fill(0));await click(magic.getByRole('button',{name:sceneLabels.cast,exact:true}));
   let n=await dnd();assert.equal(n.lastSpell?.spellId,'detect-thoughts',JSON.stringify({last:n.lastSpell,events,text:await magic.innerText()}));assert.equal(n.player.features.capacityUses['class:slot:2'],1);assert.equal(n.lastSpell.scene.description,'Piensa en la puerta');
   dialogQueue.push('2',true,'Teme al guardia');await click(magic.getByRole('button',{name:sceneLabels.task,exact:true}));
   n=await dnd();assert.equal(n.lastTask?.kind,'probe',JSON.stringify({last:n.lastTask,events,text:await magic.innerText()}));assert.equal(n.lastTask.description,'Teme al guardia');assert.equal(n.player.features.capacityUses['class:slot:2'],1);
   await magic.getByLabel(sceneLabels.spell,{exact:true}).selectOption('class|encode-thoughts');await magic.getByLabel('Participante o blanco',{exact:true}).selectOption('player');
   const beforeCancel=await dnd();dialogQueue.push(null);await click(magic.getByRole('button',{name:sceneLabels.cast,exact:true}));assert.deepEqual(await dnd(),beforeCancel);
   dialogQueue.push('La llave está bajo la mesa');await click(magic.getByRole('button',{name:sceneLabels.cast,exact:true}));n=await dnd();assert.equal(n.lastSpell.spellId,'encode-thoughts');
   dialogQueue.push(true);await click(magic.getByRole('button',{name:sceneLabels.task,exact:true}));n=await dnd();assert.equal(n.lastTask.description,'La llave está bajo la mesa');
   assert.deepEqual(errors,[]);console.log('PASS: motor 3D, lectura y profundización, consumo único, cancelación y hebra de pensamiento',mobile?'móvil':'escritorio');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
