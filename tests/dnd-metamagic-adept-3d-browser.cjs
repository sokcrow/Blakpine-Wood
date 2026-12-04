'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  {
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
   const b=input('wizard',4);b.name='Metamagia de prueba';
   b.progression.advancements[4]={kind:'feat',feat:{id:'metamagic-adept',choices:{metamagic:['quickened','subtle']}}};
   b.progression.choices.cantrips=['ray-of-frost','fire-bolt','mage-hand','chill-touch'];
   b.progression.choices.spellbook[0]='magic-missile';
   b.progression.choices.prepared=b.progression.choices.spellbook.slice(0,b.progression.choices.prepared.length);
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


   await place('ogre','hostile',['derecha'],25);
   const dnd=()=>body.evaluate(()=>ForestHorrorGame.gameState.dnd);
   const names=await body.evaluate(()=>({spell:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,confirm:FH_DND_BESTIARY_TEXT.confirm,target:FH_DND_TEXT.selectTarget||FH_DND_BESTIARY_TEXT.confirm}));
   const ui=frame.locator('.dnd-encounter details').filter({has:frame.getByLabel(names.spell,{exact:true})});
   async function cast(id,mode,dice,components){
    await open(ui);
    await ui.getByLabel(names.spell,{exact:true}).selectOption('class|'+id);
    await ui.getByLabel(names.target,{exact:true}).selectOption('map-creature-1');
    await ui.getByLabel('Metamagia del lanzamiento',{exact:true}).selectOption(mode);
    if(components)await click(ui.getByRole('checkbox',{name:names.components,exact:true}));
    const confirm=ui.getByRole('checkbox',{name:names.confirm,exact:true});
    if(!await confirm.isChecked())await click(confirm);
    await rolls(dice);await click(ui.getByRole('button',{name:names.cast,exact:true}));
   }
   await click(button('Rondas'));
   if(process.argv[3]==='subtle'){
    const revision=(await dnd()).revision;
    await cast('fire-bolt','',[.85,0],false);
    assert.equal((await dnd()).revision,revision);
    await cast('fire-bolt','subtle',[.85,0],false);
    const n=await dnd();
    assert.equal(n.lastSpell.metamagic,'subtle');assert.equal(n.lastSpell.events[0].damage,1);
    assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],1);
    assert.ok(n.creatureTurns.actionsUsed.includes('player'));
    console.log('Sutil: sin chequeo de voz o gestos y con el coste real de un punto',mobile?'844x390':'1280x720');return;
   }
   await cast('magic-missile','quickened',[0],true);
   let game=await dnd();assert.equal(game.lastSpell.castingTime,'1 bonus action');assert.equal(game.player.features.capacityUses['feat:metamagic-adept'],2);
   assert.equal(game.player.features.capacityUses['class:slot:1'],1);assert.ok(!game.creatureTurns.actionsUsed?.includes('player'));
   await cast('fire-bolt','',[.85,0],true);
   game=await dnd();assert.equal(game.lastSpell.castingTime,'1 action');assert.ok(game.creatureTurns.actionsUsed.includes('player'));
   console.log('Acelerar: dos puntos, un espacio y acción adicional; queda la acción para un truco',mobile?'844x390':'1280x720');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
