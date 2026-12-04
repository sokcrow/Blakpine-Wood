'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['athlete-skulker']){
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
   const b=input('fighter',8,'champion');b.name='Atleta y Merodeador';
   b.equipmentMode=undefined;b.weaponId='longbow';b.shield=false;b.armorId='chain';
   b.progression.advancements[4]={kind:'feat',feat:{id:'athlete',choices:{ability:'str'}}};
   b.progression.advancements[8]={kind:'feat',feat:{id:'skulker',choices:{}}};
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
   const foe='map-creature-1';
   await place('ogre','hostile',['arriba'],30);
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd);
   const pos=()=>body.evaluate(()=>window.ForestHorrorGame.position);
   const initial=await dnd();assert.equal(initial.player.features.feats.find(f=>f.id==='athlete').bonuses.str,1);
   await click(button('Rondas'));
   const motion=frame.locator('.dnd-tactical-movement');await open(motion);
   await click(button('El DM confirma que caíste al suelo'));
   assert.ok((await dnd()).player.conditions.includes('prone'));
   await click(button('Levantarte del suelo'));
   let st=await dnd();assert.equal(st.creatureTurns.tacticalMovement.standFeet,5);assert.ok(!st.player.conditions.includes('prone'));
   await click(button('Marcar o quitar tramo de trepa en tu casilla · DM'));
   await click(button('Caminar hasta 5 ft: derecha'));
   st=await dnd();assert.ok(Math.abs(st.creatureTurns.tacticalMovement.feet-5)<.01);
   assert.equal(st.creatureTurns.tacticalMovement.climbFeet,0);
   assert.match(await motion.innerText(),/10 de 30 ft gastados/);
   await click(button('Exploración'));await click(button('Rondas'));
   await open(motion);await click(button('Caminar hasta 5 ft: derecha'));
   st=await dnd();assert.ok(Math.abs(st.creatureTurns.tacticalMovement.run-5)<.01);
   await motion.getByLabel('Distancia o altura del salto en ft',{exact:true}).fill('10');
   await motion.getByLabel('Dirección de la carrera',{exact:true}).selectOption('derecha');
   const acknowledge=motion.getByLabel('El DM confirma que el salto y el aterrizaje son posibles',{exact:true});
   await click(acknowledge);const from=await pos();await click(button('Saltar en longitud'));
   assert.match(await motion.getByRole('status').innerText(),/10 ft con carrera/);
   const end=await pos();assert.ok(Math.abs((end.x-from.x)/.3048-10)<.01);
   st=await dnd();assert.ok(Math.abs(st.creatureTurns.tacticalMovement.feet-15)<.01);
   await click(button('Caminar hasta 5 ft: derecha'));
   await motion.getByLabel('Distancia o altura del salto en ft',{exact:true}).fill('4');
   await click(acknowledge);await click(button('Resolver salto de altura · DM'));
   assert.match(await motion.getByRole('status').innerText(),/Altura de 4 ft con carrera/);
   await click(button('Exploración'));
   const conceal=frame.locator('.dnd-skulker');await open(conceal);
   await click(button('Marcar ocultación efectiva en tu casilla · DM'));
   await click(conceal.getByLabel(/Ogro.*map-creature-1/i));
   await rolls([.95,.95]);await click(button('Ocultarte ante las criaturas elegidas'));
   st=await dnd();assert.deepEqual(st.player.hiddenFrom.ids,[foe]);
   await frame.locator('.dnd-action-panel select').nth(1).selectOption(foe);
   await rolls([0,0,0]);await click(button('Atacar (F)'));
   st=await dnd();assert.equal(st.actors[foe].hp,initial.actors[foe].hp);assert.deepEqual(st.player.hiddenFrom.ids,[foe]);
   await rolls([0,.9,0]);await click(button('Atacar (F)'));
   st=await dnd();assert.ok(st.actors[foe].hp<initial.actors[foe].hp);assert.equal(st.player.hiddenFrom,undefined);
   const tests=frame.locator('.dnd-test-panel');await open(tests);
   await click(tests.getByLabel('Percepción visual en luz tenue',{exact:true}));
   await click(button('Probar habilidad'));
   const dice=frame.getByRole('dialog',{name:'Tirada D20'});
   await dice.getByRole('heading',{name:'Percepción',exact:true}).waitFor();assert.equal(await dice.getByText('Desventaja',{exact:true}).count(),0);
   await click(dice.getByRole('button',{name:'Cancelar',exact:true}));
   assert.equal(dialogQueue.length,0,events.join(' / '));
   console.log('Atleta y Merodeador OK',mobile?'844x390':'1280x720');await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
