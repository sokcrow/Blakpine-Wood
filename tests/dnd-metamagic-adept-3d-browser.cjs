'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE,scene=process.argv[3]==='scene',twinned=process.argv[3]==='twinned',seeking=process.argv[3]==='seeking';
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
   const mode=process.argv[3];
   const b=input(mode==='heightened'?'sorcerer':mode==='distant'?'cleric':'wizard',scene?8:4);b.name='Metamagia de prueba';
   b.progression.advancements[4]={kind:'feat',feat:{id:'metamagic-adept',choices:{metamagic:scene?['extended','distant']:twinned?['twinned','distant']:seeking?['seeking','empowered']:mode==='heightened'?['heightened','subtle']:mode==='distant'?['distant','subtle']:
    mode==='careful'?['careful','subtle']:mode==='transmuted'?['transmuted','subtle']:mode==='empowered'?['empowered','subtle']:['quickened','subtle']}}};
   if(b.classId==='wizard'){
    b.progression.choices.cantrips=['ray-of-frost','fire-bolt','mage-hand','chill-touch'];
    b.progression.choices.spellbook[0]='magic-missile';
    b.progression.choices.prepared=b.progression.choices.spellbook.slice(0,b.progression.choices.prepared.length);
    if(twinned){b.progression.choices.spellbook[8]='invisibility';b.progression.choices.prepared[b.progression.choices.prepared.length-1]='invisibility';}
    if(mode==='careful'){
     const i=b.progression.choices.spellbook.indexOf('burning-hands');
     if(i<0)b.progression.choices.spellbook[2]='burning-hands';
     if(!b.progression.choices.prepared.includes('burning-hands'))b.progression.choices.prepared[2]='burning-hands';
    }
   }else if(mode==='heightened'){
    b.progression.choices.metamagic=['distant','quickened'];
    b.progression.choices.spells=['magic-missile','burning-hands','sleep','shield','invisibility'];
   }else{
    b.shield=false;
    if(!b.progression.choices.prepared.includes('cure-wounds'))b.progression.choices.prepared[0]='cure-wounds';
    if(!b.progression.choices.cantrips.includes('sacred-flame'))b.progression.choices.cantrips[0]='sacred-flame';
   }
   if(scene){
    b.speciesId='elf';b.subraceId='drow';b.raceChoices.languages=[];b.raceSkillReplacements=['stealth'];
    b.progression.advancements[8]={kind:'feat',feat:{id:'drow-high-magic'}};
   }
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


   if(twinned){
    await place('goblin','ally',['derecha'],5);await place('goblin','ally',['izquierda'],5);
   }else if(mode==='distant')await place('goblin','ally',['derecha'],25);
   else if(mode==='transmuted')await place('fire-elemental','hostile',['derecha'],25);
   else await place('ogre','hostile',['derecha'],mode==='heightened'||mode==='careful'?5:25);
   const dnd=()=>body.evaluate(()=>ForestHorrorGame.gameState.dnd);
   if(scene){
    const magic=frame.locator('.dnd-scene-magic');await open(magic);
    await magic.getByLabel('Conjuro de dote',{exact:true}).selectOption('feat:drow-high-magic|detect-magic');
    await magic.getByLabel('Metamagia de escena',{exact:true}).selectOption('extended');
    await click(magic.getByLabel('Confirmo los componentes requeridos',{exact:true}));
    await click(button('Lanzar magia de dote'));
    const n=await dnd(),last=n.lastSpell;
    assert.equal(last?.scene?.duration,20,JSON.stringify({last,result:await magic.getByRole('status').innerText()}));
    assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],1);
    assert.match(await magic.getByRole('status').innerText(),/20 min/);
    console.log('Prolongado duplica Detectar magia de Alta magia drow a 20 minutos de escena con un punto',mobile?'844x390':'1280x720');return;
   }
   const names=await body.evaluate(()=>({spell:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,confirm:FH_DND_BESTIARY_TEXT.confirm,target:FH_DND_TEXT.selectTarget||FH_DND_BESTIARY_TEXT.confirm}));
   const ui=frame.locator('.dnd-encounter details').filter({has:frame.getByLabel(names.spell,{exact:true})});
   async function cast(id,mode,dice,components,form=async()=>{}){
    await open(ui);
    await ui.getByLabel(names.spell,{exact:true}).selectOption('class|'+id);
    await ui.getByLabel(names.target,{exact:true}).selectOption('map-creature-1');
    const choose=ui.getByLabel('Metamagia del lanzamiento',{exact:true});
    if(mode!==''||await choose.isVisible())await choose.selectOption(mode);
    await form();
    const parts=ui.getByRole('checkbox',{name:names.components,exact:true});
    if(components&&!await parts.isChecked())await click(parts);
    const confirm=ui.getByRole('checkbox',{name:names.confirm,exact:true});
    if(!await confirm.isChecked())await click(confirm);
    await rolls(dice);await click(ui.getByRole('button',{name:names.cast,exact:true}));
   }
   if(mode==='distant'){
    const before=(await dnd()).actors['map-creature-1'].hp;
    await body.evaluate(()=>{
     const s=ForestHorrorGame.gameState.dnd;
     Object.assign(s,FHDndBestiary.adjust(s,'map-creature-1',1));
    });
    const hurt=await dnd();assert.equal(hurt.actors['map-creature-1'].hp,before-1);
    await cast('cure-wounds','',[],true);
    assert.equal((await dnd()).revision,hurt.revision);
    await cast('cure-wounds','distant',[0],true);
    const n=await dnd();assert.equal(n.lastSpell?.metamagic,'distant',JSON.stringify(n.lastSpell));
    assert.equal(n.actors['map-creature-1'].hp,before);
    console.log('Distante cura desde 25 ft a una criatura real, fuera del alcance de toque',mobile?'844x390':'1280x720');return;
   }
   await click(button('Rondas'));
   if(mode==='careful'||mode==='heightened'){
    if(mode==='careful')dialogQueue.push(true);
    await cast('burning-hands',mode,mode==='careful'?[0,0,0]:[0,0,0,.99,0],true);
    const n=await dnd(),e=n.lastSpell?.events[0];
    assert.equal(e?.saved,mode==='careful',JSON.stringify(n.lastSpell));
    assert.equal(e.damage,mode==='careful'?1:3);
    console.log(mode==='careful'?'Cuidadoso supera la salvación y conserva el medio daño de 1 PG':'Elevado convierte un éxito inicial en fallo y usa los saldos correctos',mobile?'844x390':'1280x720');return;
   }
   if(mode==='empowered'||mode==='transmuted'){
    if(mode==='empowered')dialogQueue.push('1');
    await cast('fire-bolt',mode,mode==='empowered'?[.85,.6,0]:[.85,0],true,
     async()=>{if(mode==='transmuted')await ui.getByLabel('Nuevo tipo de daño',{exact:true}).selectOption('cold');});
    const n=await dnd();assert.equal(n.lastSpell?.events[0].damage,1,JSON.stringify(n.lastSpell));
    if(mode==='transmuted')assert.equal(n.lastSpell.events[0].damageBreakdown[0].type,'cold');
    else assert.equal(n.lastSpell.poweredDice,1);
    console.log(mode==='empowered'?'Potenciado acepta el dado nuevo incluso cuando es menor':'Transmutado aplica frío al elemental inmune al fuego',mobile?'844x390':'1280x720');return;
   }
   if(seeking){
    dialogQueue.push('1');await cast('fire-bolt','seeking',[0,.85,0],true);
    const n=await dnd();assert.equal(n.lastSpell?.events[0].hit,true,JSON.stringify(n.lastSpell));
    assert.equal(n.lastSpell?.seekingUsed,true);assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],2);
    console.log('Buscador repite el d20 fallido, hace impacto y gasta dos puntos',mobile?'844x390':'1280x720');return;
   }
   if(twinned){
    await open(ui);
    await ui.getByLabel(names.spell,{exact:true}).selectOption('class|invisibility');
    await ui.getByLabel(names.target,{exact:true}).selectOption('map-creature-1');
    await ui.getByLabel('Metamagia del lanzamiento',{exact:true}).selectOption('twinned');
    await click(ui.locator('input[value="map-creature-2"]'));
    await click(ui.getByRole('checkbox',{name:names.components,exact:true}));
    await click(ui.getByRole('checkbox',{name:names.confirm,exact:true}));
    await click(ui.getByRole('button',{name:names.cast,exact:true}));
    const n=await dnd();assert.equal(n.player.spellcasting.concentration?.targets.length,2,JSON.stringify(n.lastSpell));
    assert.ok(n.actors['map-creature-1'].spellVeil&&n.actors['map-creature-2'].spellVeil);
    assert.equal(n.player.features.capacityUses['class:slot:2'],1);
    assert.equal(n.player.features.capacityUses['feat:metamagic-adept'],2);
    console.log('Gemelo aplica Invisibilidad a dos criaturas con una concentración, un espacio y dos puntos',mobile?'844x390':'1280x720');return;
   }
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
