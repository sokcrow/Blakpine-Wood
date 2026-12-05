'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['dungeon-delver','telepathic'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(20000);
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
   const caster=id==='telepathic',b=input(caster?'wizard':'fighter',4);b.name='Prueba de '+id;
   if(!caster){b.equipmentMode=undefined;b.weaponId='battleaxe';b.shield=true;b.armorId='chain';}
   if(caster){const c=b.progression.choices;c.cantrips[2]='mage-hand';c.prepared.push(c.spellbook.find(id=>!c.prepared.includes(id)));}
   b.progression.advancements[4]={kind:'feat',feat:{id,choices:caster?{ability:'int'}:{}}};
   const setup=await page.evaluate(({b,map,id})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    if(id==="telekinetic")map.initialGameState.player={floorId:floor.id,x:3*1.524,z:12*1.524};
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);
    return {magic:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,
     components:FH_DND_BESTIARY_TEXT.components,confirm:FH_DND_BESTIARY_TEXT.confirm};
   },{b,map,id});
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
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd);
   if(!caster){
    const exp=frame.locator('.dnd-expedition');await open(exp);
    await open(exp.locator('details').filter({hasText:'Buscar o notar algo'}));
    await exp.getByLabel('El DM confirma la búsqueda o el tramo de viaje',{exact:true}).check();
    await rolls([0,.9]);await click(button('Tirar búsqueda'));
    await exp.getByRole('status').filter({hasText:/1\/19.*El DM indica/}).waitFor();
    await exp.getByLabel('Qué estás buscando',{exact:true}).selectOption('other');
    await rolls([0]);await click(button('Tirar búsqueda'));
    await exp.getByRole('status').filter({hasText:/^1 →.*No detectas/}).waitFor();
    const p=(await dnd()).player, passive=10+Math.floor((p.abilities.wis-10)/2)+(p.skillProficiencies.includes('perception')?2:0);
    await exp.getByLabel('Ritmo rápido para Percepción pasiva',{exact:true}).check();
    await click(button('Comprobar Percepción pasiva'));
    await exp.getByRole('status').filter({hasText:'Percepción pasiva '+passive+' contra CD'}).waitFor();
    await open(exp.locator('details').filter({hasText:'Resolver trampa o peligro'}));
    await exp.getByLabel('Daño antes de salvación y resistencias 1',{exact:true}).fill('15');
    await exp.getByLabel('El DM confirma que el peligro afecta a mi personaje',{exact:true}).check();
    await rolls([0,.9]);await click(button('Resolver daño del peligro'));
    await exp.getByRole('status').filter({hasText:/1\/19.*3 perforante.*3 PG/}).waitFor();
    assert.equal((await dnd()).player.hp,p.hp-3);
    await exp.getByLabel('Origen del daño',{exact:true}).selectOption('other');
    await exp.getByLabel('El DM confirma que el peligro afecta a mi personaje',{exact:true}).check();
    await rolls([0]);await click(button('Resolver daño del peligro'));
    await exp.getByRole('status').filter({hasText:/^Salvación 1 →.*15 perforante.*15 PG/}).waitFor();
    assert.equal((await dnd()).player.hp,p.hp-18);
   }else{
    // El saldo dedicado no tiene un botón genérico que pueda gastarlo fuera de lanzar.
    assert.equal(await frame.getByRole('button',{name:/Usar · Detectar pensamientos/i,includeHidden:true}).count(),0);
    assert.equal((await dnd()).player.features.capacityUses?.['feat:telepathic:detect-thoughts']||0,0);
    await place('ogre','neutral',['derecha'],25);
    const tele=frame.locator('.dnd-telepathic');await open(tele);
    await tele.getByLabel('Criatura de la escena',{exact:true}).selectOption('map-creature-1');
    await open(tele.locator('details').filter({hasText:'Hablar por telepatía'}));
    await tele.getByLabel('Idioma del mensaje mental',{exact:true}).selectOption('common');
    await tele.getByLabel('Mensaje mental ficticio',{exact:true}).fill('Cruza el puente.');
    await click(button('Transmitir mensaje mental'));
    await tele.getByRole('status').filter({hasText:/Necesitas un blanco visible/}).waitFor();
    await tele.getByLabel('El DM confirma que la criatura entiende el idioma',{exact:true}).check();
    await click(button('Transmitir mensaje mental'));
    await tele.getByRole('status').filter({hasText:/recibe: «Cruza el puente.»/}).waitFor();
    await open(tele.locator('details').filter({hasText:'Detectar pensamientos'}));
    const chosen=tele.getByLabel('Recurso para Detectar pensamientos',{exact:true});
    await chosen.selectOption('free');
    await click(button('Lanzar y leer superficie'));
    assert.equal((await dnd()).player.features.capacityUses?.['feat:telepathic:detect-thoughts']||0,0);

    await tele.getByLabel('El DM confirma que el blanco habla al menos un idioma',{exact:true}).check();
    await tele.getByLabel('El DM confirma la intervención de Detectar pensamientos',{exact:true}).check();
    await click(button('Lanzar y leer superficie'));
    await tele.getByRole('status').filter({hasText:/Sin salvación/}).waitFor();
    let state=await dnd();
    assert.equal(state.player.spellcasting.concentration.targets[0],'map-creature-1');
    assert.equal(state.player.features.capacityUses['feat:telepathic:detect-thoughts'],1);
    assert.equal(state.player.features.capacityUses['class:slot:2'],undefined);
    await rolls([0]);await click(button('Sondear más profundo'));
    await tele.getByRole('status').filter({hasText:/El blanco sabe que lo sondeaste/}).waitFor();
    await rolls([.99,0]);await click(button('La criatura intenta expulsarte (acción suya)'));
    await tele.getByRole('status').filter({hasText:/INT de la criatura.*El conjuro termina/}).waitFor();
    assert.equal((await dnd()).player.spellcasting.concentration,null);
    await chosen.selectOption('2');
    await click(button('Lanzar sin enfocar'));
    await tele.getByRole('status').filter({hasText:/debes confirmar los componentes/}).waitFor();
    await tele.getByLabel('Confirmo componentes del lanzamiento con espacio',{exact:true}).check();
    await click(button('Lanzar sin enfocar'));
    await tele.getByRole('status').filter({hasText:/Concentración iniciada/}).waitFor();
    assert.equal((await dnd()).player.features.capacityUses['class:slot:2'],1);
    await click(button('Esperar 1 min'));
    await tele.getByText(/Sin concentración en Detectar pensamientos/).waitFor();
    assert.equal((await dnd()).player.spellcasting.concentration,null);
   }
   console.log((mobile?'844×390 táctil':'1280×720')+' '+id+' verificado en partida local');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
