'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE,armor=process.argv[3]==='armor',warlock=process.argv[3]==='warlock',poly=process.argv[3]==='poly',slow=process.argv[3]==='slow',grasp=process.argv[3]==='grasp';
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
   const b=input(warlock||poly||slow||grasp?'warlock':'wizard',warlock?4:8);b.name='Adepto sobrenatural y Alta magia drow';
   if(!warlock&&!poly&&!slow&&!grasp){b.speciesId='elf';b.subraceId='drow';b.raceChoices.languages=[];b.raceSkillReplacements=['stealth'];
    b.progression.advancements[8]={kind:'feat',feat:{id:'drow-high-magic'}};}
   if(grasp)b.progression.choices.cantrips=['eldritch-blast',...b.progression.choices.cantrips.filter(x=>x!=='eldritch-blast')].slice(0,b.progression.choices.cantrips.length);
   b.progression.advancements[poly||slow||grasp?8:4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:poly?'sculptor-of-flesh':slow?'mire-the-mind':grasp?'grasp-of-hadar':warlock?'thief-of-five-fates':armor?'armor-of-shadows':'eldritch-sight'}}};
   const FH_TEST_BLESS=await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    map.initialGameState.player={floorId:floor.id,x:3.5*1.524,z:12.5*1.524};
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);return FH_DND_CONTENT_TEXT.spellNames.bless;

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
   await place(slow?'mage':grasp?'ogre':'goblin',slow||grasp?'hostile':'ally',['derecha'],grasp?25:5);
   const dnd=()=>body.evaluate(()=>window.ForestHorrorGame.gameState.dnd);
   if(grasp){
    const out=await body.evaluate(()=>({spell:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,
     confirm:FH_DND_BESTIARY_TEXT.confirm,target:FH_DND_TEXT?.selectTarget||FH_DND_BESTIARY_TEXT.confirm}));
    const before=(await dnd()).actors['map-creature-1'].mapParticipant.position;
    await click(button('Rondas'));
    const panel=frame.locator('.dnd-encounter details').filter({has:frame.getByLabel(out.spell,{exact:true})});
    await open(panel);
    await panel.getByLabel(out.spell,{exact:true}).selectOption('class|eldritch-blast');
    await panel.getByLabel(out.target,{exact:true}).selectOption('map-creature-1');
    await click(panel.getByLabel(out.components,{exact:true}));
    await click(panel.getByRole('checkbox',{name:out.confirm,exact:true}));
    dialogQueue.push(true);await rolls([.99,0,.99,0]);await click(panel.getByRole('button',{name:out.cast,exact:true}));
    const n=await dnd(),after=n.actors['map-creature-1'].mapParticipant.position;
    assert.equal(n.lastSpell.events.filter(e=>e.pulledFt===10).length,1,JSON.stringify({last:n.lastSpell,events}));
    assert.ok(Math.abs(Math.hypot(after.x-before.x,after.z-before.z)/.3048-10)<1e-8);
    assert.equal(n.creatureTurns.graspUsed,true);
    console.log('Abrazo de Hadar mueve al ogro exactamente 10 ft sólo una vez pese a dos impactos',mobile?'844x390':'1280x720');
    return;
   }
   const magic=frame.locator('.dnd-scene-magic');await open(magic);
   const target=magic.getByLabel('Participante o blanco',{exact:true}),spell=magic.getByLabel('Conjuro de dote',{exact:true});
   await target.selectOption('map-creature-1');
   if(slow){
    await rolls([.95,0]);await click(panel.getByRole('button',{name:'Tirar iniciativa y empezar combate'}));
    const pass=frame.getByRole('button',{name:/Cerrar ronda/});
    let n=await dnd();assert.equal(n.creatureTurns.order[n.creatureTurns.at],'player');
    await open(magic);
    await click(magic.getByLabel('Confirmo los componentes requeridos',{exact:true}));
    await spell.selectOption('feat:eldritch-adept|slow');await target.selectOption('map-creature-1');
    dialogQueue.push('2',true);await rolls([0]);await click(button('Lanzar magia de dote'));
    n=await dnd();assert.ok(n.actors['map-creature-1'].warlockEffects.slow,JSON.stringify({last:n.lastSpell,events,order:n.creatureTurns}));
    await click(pass);await open(panel);
    const npc=frame.locator('.dnd-map-spells');await open(npc);
    await npc.getByLabel('Conjuro de la criatura del turno').selectOption('spellcasting|fireball');
    await npc.getByLabel('Resolver salvación de mi personaje contra este conjuro').check();
    dialogQueue.push(true);await rolls([.50]);await click(button('Resolver conjuro de criatura'));
    n=await dnd();const hp=n.player.hp;
    assert.equal(n.lastMapSpell.delayed.roll,11);assert.equal(n.player.hp,n.player.maxHp);
    assert.equal(n.actors['map-creature-1'].mapSpellUses['spellcasting:slot:3'],1);
    await rolls([.95]);await click(pass);
    n=await dnd();assert.equal(n.actors['map-creature-1'].warlockEffects?.slow,undefined);
    await click(pass);await open(panel);await open(npc);
    await npc.getByLabel('Conjuro de la criatura del turno').selectOption('spellcasting|fireball');
    await npc.getByLabel('Resolver salvación de mi personaje contra este conjuro').check();
    dialogQueue.push(true);await rolls([0,...Array(8).fill(0)]);await click(button('Completar conjuro retrasado de criatura'));
    n=await dnd();assert.equal(n.player.hp,hp-8);
    assert.equal(n.actors['map-creature-1'].mapSpellUses['spellcasting:slot:3'],1);
    assert.equal(n.creatureTurns.delayedSpells,undefined);
    console.log('Ralentizar: mago en mapa difiere un conjuro, supera la salvación y completa con una sola ranura y dos acciones OK',mobile?'844x390':'1280x720');
    return;
   }
   if(poly){
    const wolfOption=await body.evaluate(()=>Object.values(FHDndContent2014.monsters).filter(m=>m.type==='beast'&&m.cr<=FHDndContent2014.monsters.goblin.cr).findIndex(m=>m.id==='wolf')+1);
    assert.ok(wolfOption>0);
    await click(magic.getByLabel('Confirmo los componentes requeridos',{exact:true}));
    await spell.selectOption('feat:eldritch-adept|polymorph');
    dialogQueue.push(''+wolfOption,true,true);await click(button('Lanzar magia de dote'));
    let n=await dnd();
    assert.equal(n.actors['map-creature-1'].bestiaryId,'wolf',JSON.stringify({last:n.lastSpell,events,note:await magic.getByRole('status').textContent()}));
    assert.equal(n.actors['map-creature-1'].mapParticipant.relation,'ally');
    assert.equal(n.actors['map-creature-1'].maxHp,11);
    const end=await body.evaluate(()=>FH_DND_BESTIARY_TEXT.endConcentration);
    await click(button(end));n=await dnd();
    assert.equal(n.actors['map-creature-1'].bestiaryId,'goblin');
    assert.equal(n.actors['map-creature-1'].hp,7);
    console.log('Polimorfar en participante real y restauración al terminar concentración OK',mobile?'844x390':'1280x720');
    return;
   }
   if(warlock){
    await click(magic.getByLabel('Confirmo los componentes requeridos',{exact:true}));
    await spell.selectOption('feat:eldritch-adept|bane');
    dialogQueue.push('2');await rolls([0]);await click(button('Lanzar magia de dote'));
    const after=await dnd(),slots=after.player.features.capacityUses;
    assert.equal(after.lastSpell.scene.slotSpent,'class:slot:2',JSON.stringify({last:after.lastSpell,events,note:await magic.getByRole('status').textContent()}));
    assert.equal(slots['feat:eldritch-adept:bane'],1);assert.equal(slots['class:slot:2'],1);
    assert.ok(after.actors['map-creature-1'].warlockEffects.bane);
    await click(button('Lanzar magia de dote'));
    assert.match(await magic.getByRole('status').textContent(),/espacio del Pacto/);
    assert.equal((await dnd()).player.features.capacityUses['class:slot:2'],1);
    console.log('Perdición: salvación, espacio de Pacto, uso diario y segundo intento bloqueado OK',mobile?'844x390':'1280x720');
    return;
   }
   dialogQueue.push(FH_TEST_BLESS,'3');await click(button('Registrar fuente mágica (DM)'));
   dialogQueue.push('Runa permanente','');await click(button('Registrar fuente mágica (DM)'));
   await click(magic.getByLabel('Confirmo los componentes requeridos',{exact:true}));
   if(armor){
    await spell.selectOption('feat:eldritch-adept|mage-armor');await click(button('Lanzar magia de dote'));
    const mage=(await dnd()).player;
    assert.ok(mage.invocationEffects['mage-armor']);const expected=13+Math.floor((mage.abilities.dex-10)/2);
    assert.equal(expected,16,'la bonificación racial drow debe llegar a la fórmula');
    assert.match(await magic.getByRole('status').textContent(),new RegExp('CA '+expected));
   }
   await spell.selectOption((armor?'feat:drow-high-magic':'feat:eldritch-adept')+'|detect-magic');
   await click(button('Lanzar magia de dote'));
   assert.equal((await dnd()).player.spellcasting.concentration.spellId,'detect-magic');
   await click(button('Sentir magia'));
   assert.match(await magic.getByRole('status').textContent(),/Sientes magia/);
   await click(button('Leer auras (acción)'));
   assert.match(await magic.getByRole('status').textContent(),/Encantamiento/);
   await spell.selectOption('feat:drow-high-magic|dispel-magic');
   await click(button('Lanzar magia de dote'));
   assert.deepEqual((await dnd()).sceneMagic.map(e=>e.name),['Runa permanente']);
   const once=await dnd();
   await click(button('Lanzar magia de dote'));
   assert.equal((await dnd()).revision,once.revision);assert.match(await magic.getByRole('status').textContent(),/ya se gastó/);
   await spell.selectOption('feat:drow-high-magic|levitate');
   dialogQueue.push('130','15',true);await click(button('Lanzar magia de dote'));
   let n=await dnd();assert.equal(n.player.spellcasting.concentration.feet,15,JSON.stringify({last:n.lastSpell,events,reported:await magic.getByRole('status').textContent()}));
   dialogQueue.push('-15');await click(button('Cambiar altura de Levitar'));
   n=await dnd();assert.equal(n.player.spellcasting.concentration.feet,0);
   console.log((armor?'Armadura de sombras, ':'')+'Detectar magia, Disipar magia y Levitar OK',mobile?'844x390':'1280x720');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
