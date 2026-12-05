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
   const b=input('fighter',4);b.name='Jinete de prueba';
   b.progression.advancements[4]={kind:'feat',feat:{id:'mounted-combatant',choices:{}}};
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

   const dnd=()=>body.evaluate(()=>({dnd:ForestHorrorGame.gameState.dnd,player:ForestHorrorGame.gameState.player}));
   const mounted=frame.locator('.dnd-mount');
   await place('riding-horse','ally',['derecha'],5);
   await open(mounted);
   await mounted.getByLabel('Criatura para montar',{exact:true}).selectOption('map-creature-1');
   await mounted.getByLabel('Modo de la montura',{exact:true}).selectOption('controlled');
   dialogQueue.push(true);await click(button('Montar criatura'));
   let n=await dnd();
   assert.equal(n.dnd.player.mountedOn?.id,'map-creature-1',JSON.stringify({n,events,result:await mounted.getByRole('status').innerText()}));
   const before=n.dnd.actors['map-creature-1'].mapParticipant.position;
   const assertTogether=n=>{const p=n.dnd.actors['map-creature-1'].mapParticipant.position;assert.equal(n.player.x,p.x);assert.equal(n.player.z,p.z);};
   assertTogether(n);
   async function pick(name,direction){
    const p=frame.getByRole('dialog',{name,exact:true});
    await click(p.getByRole('button',{name:'5 ft '+direction+' en el plano',exact:true}));
    await p.waitFor({state:'detached'});await menu();await open(mounted);
   }
   await click(button('Mover la montura y al jinete'));await pick('Elegir destino de la montura','arriba');
   n=await dnd();assertTogether(n);
   assert.ok(Math.abs(Math.hypot(n.player.x-before.x,n.player.z-before.z)-1.524)<1e-7);
   await click(button('Desmontar'));await pick('Elegir casilla al desmontar','abajo');
   assert.equal((await dnd()).dnd.player.mountedOn,undefined);
   dialogQueue.push(true);await click(button('Montar criatura'));
   await place('goblin','hostile',['derecha'],5);
   await place('mage','hostile',['arriba'],25);
   const targets=frame.locator('.dnd-action-panel select').nth(1),attack=button('Atacar (F)');
   await click(button('Rondas'));
   const pass=frame.getByRole('button',{name:/Cerrar ronda/});
   await targets.selectOption('map-creature-2');
   const hp=(await dnd()).dnd.actors['map-creature-2'].hp;
   await rolls([0,.85,0]);await click(attack);
   n=await dnd();assert.ok(n.dnd.actors['map-creature-2'].hp>0&&n.dnd.actors['map-creature-2'].hp<hp,
    JSON.stringify({n:n.dnd,events}));
   await click(pass);
   assert.equal((await dnd()).dnd.creatureTurns.order[(await dnd()).dnd.creatureTurns.at],'map-creature-1');
   await open(mounted);await click(button('Correr con la montura'));
   assert.equal((await dnd()).dnd.creatureTurns.mountDash,true);
   // El goblin empieza a 5 ft a la derecha. Ir hacia arriba sale del alcance justo en el borde.
   const departureStart=events.length,departureHorse=(await dnd()).dnd.actors['map-creature-1'].hp;
   dialogQueue.push(true,false,true); // oportunidad, destinar a la montura, desviar al jinete
   await rolls([.9,0]);
   await click(button('Mover la montura y al jinete'));await pick('Elegir destino de la montura','arriba');
   n=await dnd();assertTogether(n);
   assert.match(events[departureStart]||'',/ataque de oportunidad/i,'una salida lateral desde el borde debe provocar');
   assert.equal(n.dnd.lastEncounterAction?.targetId,'player');
   assert.equal(n.dnd.actors['map-creature-1'].hp,departureHorse);
   assert.ok(n.dnd.creatureTurns.reactionsUsed.includes('map-creature-2'));
   assert.ok(!n.dnd.creatureTurns.reactionsUsed.includes('player'));
   await click(button('Mover la montura y al jinete'));await pick('Elegir destino de la montura','abajo');

   await click(pass);await open(panel);
   await panel.getByLabel('Ataque de la criatura del turno',{exact:true}).selectOption('action-0');
   await panel.getByLabel('Blanco del ataque de criatura',{exact:true}).selectOption('map-creature-1');
   const horse=(await dnd()).dnd.actors['map-creature-1'].hp;
   dialogQueue.push(true);await rolls([.9,0]);await click(button('Ejecutar ataque de criatura'));
   n=await dnd();assert.equal(n.dnd.lastEncounterAction?.targetId,'player');
   assert.equal(n.dnd.actors['map-creature-1'].hp,horse);
   assert.ok(!n.dnd.creatureTurns.reactionsUsed?.includes('player'));
   await click(pass);
   const area=frame.locator('.dnd-map-spells');await open(area);
   await area.getByLabel('Conjuro de la criatura del turno',{exact:true}).selectOption('spellcasting|fireball');
   await click(area.getByLabel('Resolver salvación de la montura contra el área',{exact:true}));
   dialogQueue.push(true);await rolls([0,...Array(8).fill(0)]);await click(button('Resolver conjuro de criatura'));
   n=await dnd();assert.equal(n.dnd.lastMapSpell?.mountResult?.save.success,false);
   assert.equal(n.dnd.lastMapSpell.mountResult.damage,4);
   assert.equal(n.dnd.actors['map-creature-1'].hp,horse-4);
   for(let i=0;i<4;i++)await click(pass);
   await open(area);
   await area.getByLabel('Conjuro de la criatura del turno',{exact:true}).selectOption('spellcasting|fireball');
   await click(area.getByLabel('Resolver salvación de la montura contra el área',{exact:true}));
   dialogQueue.push(true);await rolls([.99,...Array(8).fill(0)]);await click(button('Resolver conjuro de criatura'));
   n=await dnd();assert.equal(n.dnd.lastMapSpell.mountResult.save.success,true);assert.equal(n.dnd.lastMapSpell.mountResult.damage,0);
   assert.equal(n.dnd.actors['map-creature-1'].hp,horse-4);
   console.log('Montar, mover juntos, desmontar, ventaja cuerpo a cuerpo, desviar ataque y mitad de daño tras fallo en DES OK',mobile?'844x390':'1280x720');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
