'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['martial-styles','command-rally'].filter(x=>!process.argv[3]||x===process.argv[3])){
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
   // El DM juega a mano a las criaturas en este test: IA de combate apagada.
   await page.addInitScript(()=>{try{localStorage.setItem('fh_dnd_creature_ai_v1','0');}catch{}});
   await page.addInitScript(mobile=>{
    localStorage.setItem('fh_editor_help_seen_v2','1');
    const random=Math.random;Math.random=()=>window.testSceneDice?.length?window.testSceneDice.shift():random();
    if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen not granted in test'));
   },mobile);
   await page.goto(base+'index.html?editor=1',{waitUntil:'domcontentloaded'});
   const command=id==='command-rally';
   const b=input('fighter',8,'champion');b.name='Adepto marcial e Iniciado en combate';
   b.equipmentMode=undefined;b.weaponId='longsword';b.shield=false;b.armorId='chain';
   b.progression.advancements[4]={kind:'feat',feat:{id:'martial-adept',choices:{maneuvers:command?['commanders-strike','feinting-attack']:['precision-attack','menacing-attack']}}};
   b.progression.advancements[8]={kind:'feat',feat:{id:'fighting-initiate',choices:{style:'superior-technique',maneuver:command?'rally':'trip-attack'}}};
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
   const foe='map-creature-1',expert='feat:martial-adept',style='feat:fighting-initiate';
   if(command){
    await place('ogre','hostile',['derecha'],25);
    await place('goblin','ally',['derecha'],30);
   }else await place('ogre','hostile',['derecha'],5);
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd),pass=frame.getByRole('button',{name:/Cerrar ronda/});
   const initial=await dnd();await frame.locator('.dnd-action-panel select').nth(1).selectOption(foe);
   await click(button('Rondas'));
   if(command){
    const mdl=frame.locator('.dnd-martial');await open(mdl);
    const ally='map-creature-2';await mdl.getByLabel('Blanco de la maniobra',{exact:true}).selectOption(ally);
    dialogQueue.push(true,'1');await rolls([0,.9,0]);await click(button('Ordenar ataque del aliado'));
    let st=await dnd();assert.ok(st.actors[foe].hp<initial.actors[foe].hp,JSON.stringify({hit:st.lastEncounterAction,events}));
    assert.deepEqual(st.creatureTurns.reactionsUsed,[ally]);assert.ok(st.creatureTurns.bonusActionsUsed.includes('player'));
    assert.equal(st.creatureTurns.martialAttacks,1);
    await click(pass);await click(pass);await click(pass);await open(mdl);
    await mdl.getByLabel('Blanco de la maniobra',{exact:true}).selectOption(ally);
    dialogQueue.push(true,true);await rolls([.95]);await click(button('Reagrupar (acción adicional)'));
    st=await dnd();assert.equal(st.actors[ally].temporaryHp,5);assert.equal(st.player.features.capacityUses[style],1);
    console.log('Ataque del comandante y Reagrupar OK',mobile?'844x390':'1280x720');await page.close();continue;
   }
   dialogQueue.push('1');await rolls([.175,0,0]);await click(button('Atacar (F)'));
   let st=await dnd();
   assert.ok(st.actors[foe].hp<initial.actors[foe].hp,'un 4 empata CA con +7; el D6 rescata el impacto');
   assert.equal(st.player.features.capacityUses[expert],1);
   assert.equal(st.player.features.capacityUses[style],undefined);
   await click(pass);await click(pass);
   dialogQueue.push(null,'2','FUE');await rolls([.9,0,.9,0]);await click(button('Atacar (F)'));
   st=await dnd();assert.equal(st.lastMartial?.id,'trip-attack',JSON.stringify({last:st.lastMartial,events}));
   assert.ok(st.actors[foe].conditions.includes('prone'));assert.equal(st.player.features.capacityUses[style],1);
   await click(button('Exploración'));
   const rest=frame.locator('details.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})});await open(rest);
   await click(rest.getByRole('button',{name:'Confirmar descanso corto',exact:true}));
   st=await dnd();assert.equal(st.player.features.capacityUses[expert],0);assert.equal(st.player.features.capacityUses[style],0);
   assert.equal(dialogQueue.length,0,events.join(' / '));
   console.log('Precisión y Técnica superior OK',mobile?'844x390':'1280x720');await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
