'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['mage-slayer','war-caster'].filter(x=>!process.argv[3]||x===process.argv[3])){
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
   const slayer=id==='mage-slayer',b=input('fighter',4,slayer?'champion':'eldritch-knight');b.name='Prueba de '+id;
   if(!slayer){b.progression.choices.cantrips=['fire-bolt','blade-ward'];b.progression.choices.spells=['magic-missile','burning-hands','shield','chromatic-orb'];assert.ok(b.shield);}
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:{}}};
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
   await place(slayer?'mage':'ogre','hostile',['derecha'],5);
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd),pass=frame.getByRole('button',{name:/Cerrar ronda/});
   const foe='map-creature-1';
   await frame.locator('.dnd-action-panel select').nth(1).selectOption(foe);
   await click(button('Rondas'));
   const initial=await dnd();
   if(slayer){
    await click(pass);
    const magic=panel.locator('.dnd-map-spells');await open(magic);
    const picks=magic.getByLabel('Conjuro de la criatura del turno',{exact:true});
    await picks.selectOption('spellcasting|fireball');
    await click(magic.getByLabel('Resolver salvación de mi personaje contra este conjuro',{exact:true}));
    dialogQueue.push(true,true);
    await rolls([0,.85,...Array(8).fill(0),.85,0]);
    await click(button('Resolver conjuro de criatura'));
    let s=await dnd();
    assert.deepEqual(s.lastMapSpell?.save?.dice,[1,18],JSON.stringify(s.lastMapSpell));
    assert.equal(s.lastMapSpell.save.success,true);assert.equal(s.lastMapSpell.damage,4);
    assert.equal(s.player.hp,initial.player.hp-4);assert.ok(s.actors[foe].hp<initial.actors[foe].hp);
    assert.ok(s.creatureTurns.reactionsUsed.includes('player'));assert.ok(s.creatureTurns.actionsUsed.includes(foe));
    assert.equal(s.actors[foe].mapSpellUses['spellcasting:slot:3'],1);
    await click(pass);await click(pass);await open(magic);
    await picks.selectOption('spellcasting|fly');
    dialogQueue.push(true,true);await rolls([.91,.1,.91,0]);
    await click(button('Resolver conjuro de criatura'));
    s=await dnd();assert.equal(s.lastMapSpell?.spellId,'fly');assert.equal(s.lastMapSpell.retaliation?.hit,true);
    assert.equal(s.actors[foe].spellcasting?.concentration,null);
   }else{
    const spellMenu=frame.getByRole('button',{name:'Lanzar conjuro',exact:true});
    const details=frame.locator('.dnd-encounter details').filter({has:frame.getByText('Conjuro',{exact:true})});
    await open(details);
    const selects=details.locator('select');
    await selects.nth(0).selectOption('class|fire-bolt');await selects.nth(1).selectOption(foe);
    await click(details.getByLabel('Confirmar componentes verbales, somáticos y materiales disponibles',{exact:true}));
    await click(details.getByLabel('Confirmar alcance, visibilidad y requisitos del objetivo',{exact:true}));
    await rolls([.96,.91,0]);await click(spellMenu);
    let s=await dnd();
    assert.equal(s.lastSpell?.spellId,'fire-bolt',JSON.stringify(s.lastSpell));
    await open(panel);await click(pass);
    dialogQueue.push('2',true);await rolls([0]);
    await click(button('Alejar criatura del turno'));
    s=await dnd();assert.equal(s.lastOpportunity?.attack?.spellId,'magic-missile',JSON.stringify({last:s.lastOpportunity,events}));
    assert.equal(s.lastOpportunity.attack.damage,6);
    assert.equal(s.lastSpell.castingTime,'reaction');
    assert.ok(s.creatureTurns.reactionsUsed.includes('player'));
    assert.ok(!s.creatureTurns.actionsUsed?.includes(foe));
    assert.equal(s.player.features.capacityUses['class:slot:1'],1);
    assert.ok(s.actors[foe].hp<initial.actors[foe].hp);
   }
   assert.equal(dialogQueue.length,0,'No se consumió el diálogo esperado: '+events.join(' / '));
   console.log(id+' OK',mobile?'844x390':'1280x720');await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
