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
   const mode=process.argv[3]||'gunner',lance=mode==='lance',pact=mode==='pact'||mode==='pact-reopen',smite=mode.startsWith('smite'),shroud=mode==='shroud',depths=mode==='depths',freedom=mode==='freedom',flies=mode==='flies',tomb=mode==='tomb'||mode==='tomb-explore',gift=mode==='gift'||mode==='gift-control',nativeHex=mode.startsWith('hex-'),bladeHex=mode.startsWith('blade-'),hex=nativeHex||bladeHex||mode==='maddening'||mode==='relentless',undying=mode.startsWith('undying'),bones=mode==='undying-bones',waterAttack=mode.startsWith('water-attack-'),waterFree=mode==='water-attack-free',ghost=mode==='ghost',investment=mode==='investment'||mode==='investment-reopen',protectors=mode==='protectors',tal=mode.startsWith('tal-'),book=mode.startsWith('book-'),enabled=mode==='gunner';
   const b=input(lance||pact||smite||shroud||depths||freedom||flies||tomb||gift||hex||undying||waterAttack||ghost||investment||protectors||tal||book?'warlock':'fighter',protectors||mode==='tal-bond'?12:shroud?16:lance||pact||smite||depths||freedom||flies||tomb||gift||hex||undying||waterAttack||ghost||investment||protectors||tal||book?8:5,bladeHex?'hexblade':null);b.name='Últimas dotes · '+mode;b.shield=false;
   if(book){
    const c=b.progression.choices;c.pact='tome';c.tome=['guidance','light','message'];
    c.invocations=c.invocations.map(id=>['thirsting-blade','lifedrinker'].includes(id)?'devils-sight':id);
    if(mode!=='book-control')b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:mode==='book-moon'?'aspect-of-the-moon':'far-scribe'}}};
   }else if(tal){
    b.progression.choices.pact='talisman';
    if(mode==='tal-bond')b.progression.advancements[12]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'bond-of-the-talisman'}}};
    else    b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:mode==='tal-protection'?'protection-of-the-talisman':'rebuke-of-the-talisman'}}};
   }else if(protectors){
    const c=b.progression.choices;c.pact='tome';c.tome=['guidance','light','message'];
    c.invocations=c.invocations.map(id=>['thirsting-blade','lifedrinker'].includes(id)?'devils-sight':id);
    b.progression.advancements[12]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'gift-of-the-protectors'}}};
   }else if(investment){
    b.progression.choices.pact='chain';
    b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'investment-of-the-chain-master'}}};
   }else if(ghost){
    b.weaponId='lightCrossbow';
    b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'ghostly-gaze'}}};
   }else if(waterAttack){
    b.weaponId='club';
    if(waterFree)b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'tricksters-escape'}}};
   }else if(undying){
    if(!b.progression.choices.cantrips.includes('eldritch-blast'))b.progression.choices.cantrips[0]='eldritch-blast';
    b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'undying-servitude'}}};
   }else if(lance){
    b.progression.choices.cantrips=['eldritch-blast',...b.progression.choices.cantrips.filter(x=>x!=='eldritch-blast')].slice(0,b.progression.choices.cantrips.length);
    b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'lance-of-lethargy'}}};
   }else if(hex){
    b.abilities.cha=16;b.method='custom';b.customNote='Invocaciones de maldición';
    if(bladeHex)b.progression.subclassId='hexblade';
    else if(!nativeHex)b.progression.choices.invocations[b.progression.choices.invocations.length-1]='sign-of-ill-omen';
    else{
     if(!b.progression.choices.spells.includes('hex'))b.progression.choices.spells[0]='hex';
     if(!b.progression.choices.cantrips.includes('eldritch-blast'))b.progression.choices.cantrips[0]='eldritch-blast';
    }
    b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:mode.replace(/^(?:hex|blade)-/,'')+'-hex'}}};
   }else if(gift){
    b.progression.choices.pact='chain';
    b.progression.advancements[4]={kind:'feat',feat:{id:'magic-initiate',choices:{magicClass:'cleric',cantrips:['sacred-flame','thaumaturgy'],spell:'cure-wounds'}}};
    b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'gift-of-the-ever-living-ones'}}};
   }else if(flies||tomb){
    b.abilities.cha=16;b.method='custom';b.customNote='Prueba de invocación';
    b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:flies?'cloak-of-flies':'tomb-of-levistus'}}};
   }else if(depths||freedom){
    b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:depths?'gift-of-the-depths':'tricksters-escape'}}};
   }else if(shroud){
    b.progression.advancements[16]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'shroud-of-shadow'}}};
   }else if(smite){
    b.progression.choices.pact='blade';
    b.progression.advancements[8]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'eldritch-smite'}}};
   }else if(pact){
    b.progression.choices.pact='blade';
    if(!b.progression.choices.spells.includes('invisibility'))b.progression.choices.spells[2]='invisibility';
    b.progression.advancements[4]={kind:'feat',feat:{id:'eldritch-adept',choices:{invocation:'improved-pact-weapon'}}};
   }else if(enabled)b.progression.advancements[4]={kind:'feat',feat:{id:'gunner',choices:{ability:'dex'}}};
   const project=await page.evaluate(({b,map,gift,ghost})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    if(gift)p.hp=1;
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
    const floor=map.floors[0],spawn=floor.items.find(x=>x.type==='spawn');
    floor.items=[{...floor.items.find(x=>x.type==='room'),x:1,y:1,w:29,h:23,blocksViewOutside:false},{...spawn,x:3,y:12}];
    if(ghost)floor.items.push({id:'pared_espectral_real',type:'wall',a:{x:4,y:6},b:{x:4,y:17},heightFt:10,widthFt:0});
    map.initialGameState.player={floorId:floor.id,x:3.5*1.524,z:12.5*1.524};
    map.initialGameState.clock={year:2026,month:6,day:1,minutes:720};
    importProject(map);
    return map;
   },{b,map,gift,ghost});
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
   const reopen=async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.evaluate(map=>importProject(map),project);
    if(!await modes.isVisible())await click(page.locator('#subbar > .fh-overflow-toggle'));
    await click(modes);await click(page.locator('#fhModesDndLocal'));if(await start.isVisible())await click(start);
    await click(dialog.locator('.dnd-saved-characters > summary'));
    await click(dialog.getByRole('button',{name:'Jugar con esta ficha',exact:true}));
    await dialog.waitFor({state:'detached'});
    await page.waitForFunction(()=>preview3DRunning,{},{timeout:60000});await menu();
   };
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


   const dnd=()=>body.evaluate(()=>ForestHorrorGame.gameState.dnd);
   if(tal){
    const hp=(await dnd()).player.hp;
    if(mode==='tal-protection'){
     const exp=frame.locator('.dnd-expedition');await open(exp);
     const trap=exp.locator('details').filter({hasText:'Resolver trampa o peligro'});await open(trap);
     await trap.getByLabel('Salvación del peligro').selectOption('dex');
     await trap.getByLabel('CD del peligro').fill('4');
     await trap.getByLabel('Daño si supera la salvación').selectOption('none');
     await trap.getByLabel('Daño antes de salvación y resistencias 1').fill('8');
     await trap.getByLabel('El DM confirma que el peligro afecta a mi personaje').check();
     dialogQueue.push(true);await rolls([0,.999]);await click(button('Resolver daño del peligro'));
     const n=await dnd();
     assert.equal(n.player.hp,hp);
     assert.equal(n.player.features.capacityUses?.['invocation:protection-of-the-talisman'],1,JSON.stringify({events,element:await trap.getByRole('status').innerText()}));
    }else if(mode==='tal-bond'){
     await place('goblin','ally',['derecha'],5);
     const inv=frame.locator('.dnd-invocation-senses');await open(inv);
     await inv.getByLabel('Nuevo portador del talismán').selectOption('map-creature-1');
     dialogQueue.push(true);await click(button('Pasar o recuperar el talismán'));
     const read=()=>body.evaluate(()=>{const p=ForestHorrorGame.gameState.player;return {x:p.x,z:p.z};});
     const initial=await read(),key='invocation:bond-of-the-talisman';
     dialogQueue.push(true);await click(button('Vínculo del Talismán: ir al portador (acción)'));
     const first=await dnd(),position=await read();
     assert.notDeepEqual(position,initial);assert.equal(first.player.features.capacityUses?.[key],1);
     const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)/.3048;
     const npc=first.actors['map-creature-1'].mapParticipant.position;
     assert.ok(Math.abs(distance(position,npc)-5)<1e-8);
     dialogQueue.push(true);await click(button('Vínculo del Talismán: traer al portador (su acción)'));
     const second=await dnd();
     assert.equal(second.player.features.capacityUses?.[key],2);
     assert.notDeepEqual(second.actors['map-creature-1'].mapParticipant.position,npc);
     assert.ok(Math.abs(distance(position,second.actors['map-creature-1'].mapParticipant.position)-5)<1e-8);
    }else{
     await place('ogre','hostile',['derecha'],5);
     await click(button('Rondas'));await click(frame.getByRole('button',{name:/Cerrar ronda/}));await open(panel);
     await panel.getByLabel('Ataque de la criatura del turno').selectOption('action-0');
     await panel.getByLabel('Blanco del ataque de criatura').selectOption('player');
     const old=await dnd(),x=old.actors['map-creature-1'].mapParticipant.position.x;
     dialogQueue.push(true,'10');await rolls([.85,0,0]);await click(button('Ejecutar ataque de criatura'));
     const n=await dnd();
     assert.ok(n.player.hp<hp);
     assert.equal(n.lastRebuke?.pushed,10,JSON.stringify({events,hit:n.lastEncounterAction,rebuke:n.lastRebuke}));
     assert.ok(Math.abs((n.actors['map-creature-1'].mapParticipant.position.x-x)/.3048-10)<1e-5);
     assert.equal(n.actors['map-creature-1'].hp,old.actors['map-creature-1'].hp-3);
     assert.ok(n.creatureTurns.reactionsUsed.includes('player'));
    }
    console.log('Talismán:',mode,mobile?'844x390':'1280x720');return;
   }
   if(book){
    if(mode==='book-scribe'){
     await place('goblin','ally',['derecha'],5);
     const inv=frame.locator('.dnd-invocation-senses');await open(inv);
     await inv.getByLabel('Nombre para Escriba lejano').selectOption('map-creature-1');
     const before=await dnd(); const cap=JSON.stringify(before.player.features.capacityUses||{});
     dialogQueue.push(true);await click(button('Firmar página de Escriba lejano (acción del firmante)'));
     await inv.getByLabel('Mensaje escrito (máximo 25 palabras)').fill('Nos vemos junto al umbral.');
     dialogQueue.push(true);await click(button('Enviar por el Libro de las Sombras (acción)'));
     const note=(await dnd()).player.scribePage.messages[0];assert.equal(note.message,'Nos vemos junto al umbral.');
     assert.equal(note.delivered,true);
     await inv.getByLabel('Intercambio para responder').selectOption(String(note.sequence));
     await inv.getByLabel('Respuesta inmediata · DM (máximo 25 palabras)').fill('Te espero.');
     dialogQueue.push(true);await click(button('Anotar la respuesta inmediata · DM'));
     assert.equal((await dnd()).player.scribePage.messages[0].reply,'Te espero.');
     assert.equal(JSON.stringify((await dnd()).player.features.capacityUses||{}),cap);
     await click(frame.getByRole('button',{name:'Esperar 1 min',exact:true}));
     assert.equal((await dnd()).player.scribePage.messages.length,0);
    }else{
     const rest=frame.locator('details').filter({has:frame.getByText('Descansos',{exact:true})}).last();
     const sleep=frame.locator('.dnd-forced-sleep');await open(sleep);
     dialogQueue.push(true);await click(button('Resolver sueño impuesto por un efecto · DM'));
     let n=await dnd();
     assert.equal(n.player.conditions.includes('unconscious'),mode==='book-control');
     if(mode==='book-control'){
      await click(button('Terminar sueño impuesto · DM'));assert.equal((await dnd()).player.conditions.includes('unconscious'),false);
     }else{
      const exp=frame.locator('.dnd-expedition');await open(exp);
      const trap=exp.locator('details').filter({hasText:'Resolver trampa o peligro'});await open(trap);
      await trap.getByLabel('Salvación del peligro').selectOption('none');
      await trap.getByLabel('Daño antes de salvación y resistencias 1').fill('4');
      await trap.getByLabel('El DM confirma que el peligro afecta a mi personaje').check();
      await click(button('Resolver daño del peligro'));
      n=await dnd();assert.ok(n.player.hp<n.player.maxHp);
      const minute=()=>body.evaluate(()=>FHWeatherCore.absoluteMinute(ForestHorrorGame.gameState.clock));
      await open(rest);
      const before=await minute();
      dialogQueue.push(true);await click(button('Aspecto de la Luna: descanso en vigilia (8 h)'));
      const after=await minute();assert.ok(Math.abs(after-before-480)<0.11,JSON.stringify({before,after,events}));
      n=await dnd();assert.equal(n.player.hp,n.player.maxHp);assert.equal(n.player.conditions.includes('unconscious'),false);
     }
    }
    console.log('Tomo:',mode,mobile?'844x390':'1280x720');return;
   }
   if(protectors){
    const inv=frame.locator('.dnd-invocation-senses');await open(inv);
    await inv.getByLabel('Nombre para la página de protectores').selectOption('player');
    dialogQueue.push(true);await click(button('Escribir nombre en la página (acción del firmante)'));
    const before=await dnd();assert.deepEqual(before.player.protectorsPage?.ids,['player']);
    const p=frame.locator('.dnd-expedition');await open(p);
    const traps=p.locator('details').filter({hasText:'Resolver trampa o peligro'});await open(traps);
    await traps.getByLabel('Salvación del peligro').selectOption('none');
    await traps.getByLabel('Daño antes de salvación y resistencias 1').fill(String(before.player.hp));
    await traps.getByLabel('El DM confirma que el peligro afecta a mi personaje').check();
    await click(button('Resolver daño del peligro'));
    const first=await dnd();
    assert.equal(first.player.hp,1);assert.equal(first.player.features.capacityUses['invocation:gift-of-the-protectors'],1);
    assert.equal(first.lastProtectorSave?.id,'player');
    await traps.getByLabel('Daño antes de salvación y resistencias 1').fill('1');
    await traps.getByLabel('El DM confirma que el peligro afecta a mi personaje').check();
    await click(button('Resolver daño del peligro'));
    assert.equal((await dnd()).player.hp,0);
    console.log('Don de los protectores: la página salvó al firmante a 1 PG una vez; el siguiente peligro sí lo dejó a 0.',mobile?'844x390':'1280x720');return;
   }
   if(investment){
    await place('deva','hostile',['derecha'],5);
    const inv=frame.locator('.dnd-invocation-senses');await open(inv);
    await inv.getByLabel('Forma de familiar').selectOption('imp');
    await inv.getByLabel('Velocidad concedida al familiar').selectOption('swim');
    dialogQueue.push(true);await click(button('Encontrar e investir familiar'));
    const picker=frame.getByRole('dialog',{name:'Posición del familiar de la Cadena'});
    await click(picker.getByRole('button',{name:'10 ft derecha en el plano'}));
    await picker.waitFor({state:'detached'});await menu();
    let n=await dnd(),id=n.player.chainFamiliarId;
    assert.ok(n.actors[id]?.chainBond.invested);
    assert.equal(n.lastInvestment.castingMinutes,70);
    assert.equal(n.player.features.capacityUses?.['class:slot:4']??0,0);
    await click(button('Rondas'));await open(inv);
    await click(button('Ordenar al familiar que ataque (acción adicional)'));
    n=await dnd();assert.ok(n.creatureTurns.bonusActionsUsed.includes('player'));
    if(mode==='investment-reopen'){
     const coins=n.player.inventory.coins;
     await reopen();n=await dnd();
     assert.equal(n.player.chainFamiliarId,id);
     assert.equal(n.actors[id]?.chainBond.invested,true);
     assert.equal(n.actors[id]?.chainBond.attackOrder,true);
     assert.deepEqual(n.player.inventory.coins,coins);
     assert.ok(n.creatureTurns.bonusActionsUsed.includes('player'));
    }

    const pass=frame.getByRole('button',{name:/Cerrar ronda/});await click(pass);await open(panel);
    await panel.getByLabel('Ataque de la criatura del turno').selectOption('action-1');
    await panel.getByLabel('Blanco del ataque de criatura').selectOption(id);
    const hp=n.actors[id].hp;dialogQueue.push(true);await rolls([.85,0,0,0,0,0]);
    await click(button('Ejecutar ataque de criatura'));
    n=await dnd();assert.ok(n.creatureTurns.reactionsUsed?.includes('player'),JSON.stringify({events,strike:n.lastEncounterAction,status:await panel.getByRole('status').textContent()}));
    assert.equal(n.actors[id].hp,hp-4);
    await click(pass);await open(inv);
    dialogQueue.push(true);await click(button('Alternar marcha y velocidad concedida del familiar · DM'));
    const speed=await body.evaluate((_,f)=>FHDndCombat.movementSpeed(ForestHorrorGame.gameState.dnd.actors[f]),id);
    assert.equal(speed,40);
    await open(panel);
    await panel.getByLabel('Ataque de la criatura del turno').selectOption('action-0');
    await panel.getByLabel('Blanco del ataque de criatura').selectOption('map-creature-1');
    await rolls([.85,0,.2,0,0,0]);await click(button('Ejecutar ataque de criatura'));
    n=await dnd();
    assert.equal(n.lastInvestmentSave?.dc,n.player.spellcasting.dc);
    assert.equal(n.lastEncounterAction.damageBreakdown[0].magical,true);
    console.log('Inversión del Maestro de la Cadena: ritual real, nado 40 ft, resistencia por reacción y aguijón mágico con CD del brujo.',mobile?'844x390':'1280x720');return;
   }
   if(ghost){
    await body.evaluate(()=>{
     const state=ForestHorrorGame.gameState.dnd;let s=state;
     for(const [id,x] of [['behind-wall',5.5],['far-from-gaze',12.5]])s=FHDndParticipants.place(s,
      {id,species:'goblin',relation:'hostile',position:{x:x*1.524,z:12.5*1.524,floor:0}},{canOccupy:()=>true});
     Object.assign(state,s);
    });
    const canvas=frame.locator('canvas[data-fh-spectral-creatures]');
    assert.equal(await canvas.getAttribute('data-fh-spectral-creatures'),'0');
    const panel=frame.locator('.dnd-invocation-senses');await open(panel);
    await click(button('Activar Mirada fantasmal (acción)'));
    await frame.locator('canvas[data-fh-spectral-creatures="1"]').waitFor({state:'visible'});
    let n=await dnd();assert.equal(n.player.spellcasting.concentration.spellId,'ghostly-gaze');
    assert.equal(n.player.features.capacityUses['invocation:ghostly-gaze'],1);
    assert.ok(Number(await canvas.getAttribute('data-fh-spectral-edges'))>0);
    const profile=await body.evaluate(()=>FHDndCombat.attackProfile(ForestHorrorGame.gameState.dnd.player));
    assert.equal(profile.id,'lightCrossbow');assert.ok(profile.rangeFt>=10);
    const a=frame.locator('.dnd-action-panel');await a.locator('select').nth(1).selectOption('behind-wall');
    assert.equal(await a.getByRole('button',{name:'Atacar (F)'}).isEnabled(),false);
    await open(panel);await click(button('Terminar Mirada fantasmal'));
    await frame.locator('canvas[data-fh-spectral-creatures="0"]').waitFor({state:'visible'});
    n=await dnd();assert.equal(n.player.spellcasting.concentration,null);
    await click(button('Esperar 1 min'));
    assert.equal(await canvas.getAttribute('data-fh-spectral-edges'),'0');
    console.log('Mirada fantasmal: silueta a 10 ft tras muro real, blanco a 45 ft no aparece, muro cubre ataque y la vista termina con la concentración.',mobile?'844x390':'1280x720');return;
   }
   if(waterAttack){
    await place('ogre','hostile',['derecha'],5);
    const motion=frame.locator('.dnd-tactical-movement');await open(motion);
    await click(button('Marcar o quitar inmersión completa · DM'));
    assert.equal((await dnd()).player.creatureEnvironment.underwater,true);
    if(waterFree){
     const magic=frame.locator('.dnd-scene-magic');await open(magic);
     await magic.getByLabel('Conjuro de dote').selectOption('feat:eldritch-adept|freedom-of-movement');
     await magic.getByRole('checkbox',{name:'Confirmo los componentes requeridos'}).check();
     await click(button('Lanzar magia de dote'));
     assert.ok((await dnd()).player.warlockEffects?.['freedom-of-movement']);
    }
    const p=frame.locator('.dnd-action-panel'),target=p.locator('select').nth(1),attack=p.getByRole('button',{name:'Atacar (F)'});
    await click(button('Rondas'));await target.selectOption('map-creature-1');
    const hp=(await dnd()).actors['map-creature-1'].hp;
    await rolls([.999,0,0]);await click(attack);
    const n=await dnd();assert.ok(n.creatureTurns.actionsUsed.includes('player'));
    if(waterFree)assert.ok(n.actors['map-creature-1'].hp<hp);
    else assert.equal(n.actors['map-creature-1'].hp,hp);
    console.log('Ataque sumergido con garrote:',waterFree?'impactó con Libertad de movimiento':'falló con desventaja',mobile?'844x390':'1280x720');return;
   }
   if(undying){
    const und=frame.locator('.dnd-undying');
    if(bones){
     await open(und);dialogQueue.push(true);await click(button('Marcar pila de huesos · DM'));
     const picker=frame.getByRole('dialog',{name:'Pila de huesos humanoides'});
     await click(picker.getByRole('button',{name:'5 ft arriba en el plano'}));await picker.waitFor({state:'detached'});
     await menu();await open(und);
     const boneId=(await dnd()).undeadBones[0].id;
     await und.getByLabel('Restos humanoides del mapa').selectOption('bones:'+boneId);
    }else{
     await place('goblin','hostile',['arriba'],5);
     const out=await body.evaluate(()=>({spell:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,
     confirm:FH_DND_BESTIARY_TEXT.confirm,target:FH_DND_TEXT.selectTarget}));
    const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByLabel(out.spell,{exact:true})});
    await open(magic);
    await magic.getByLabel(out.spell,{exact:true}).selectOption('class|eldritch-blast');
    await magic.getByLabel(out.target,{exact:true}).selectOption('map-creature-1');
    for(const label of [out.components,out.confirm])await magic.getByRole('checkbox',{name:label,exact:true}).check();
    await rolls(Array(24).fill(.999));await click(magic.getByRole('button',{name:out.cast,exact:true}));
    assert.equal((await dnd()).actors['map-creature-1'].hp,0);
     await open(und);
     await und.getByLabel('Restos humanoides del mapa').selectOption('map-creature-1');
     await und.getByLabel('Forma no muerta').selectOption('zombie');
    }
    dialogQueue.push(true);await click(button('Animar restos (1 minuto)'));
    let n=await dnd();const id=n.lastUndying?.created;
    assert.ok(id,JSON.stringify({events,message:await und.getByRole('status').innerText()}));
    assert.equal(n.actors['map-creature-1'],undefined);
    if(bones)assert.equal(n.undeadBones.length,0);
    assert.equal(n.actors[id].bestiaryId,bones?'skeleton':'zombie');
    assert.equal(n.actors[id].mapParticipant.relation,'ally');
    assert.equal(n.actors[id].raisedUndead.controlled,true);
    assert.equal(n.player.features.capacityUses['invocation:undying-servitude'],1);
    assert.equal(n.player.features.capacityUses['class:slot:4']??0,0);
    await place('ogre','hostile',['derecha'],5);
    await click(button('Rondas'));await open(und);
    await und.getByLabel('Sirviente no muerto').selectOption(id);
    await und.getByLabel('Blanco de la orden').selectOption('map-creature-1');
    await click(button('Ordenar ataque (acción adicional)'));
    n=await dnd();
    assert.equal(n.actors[id].raisedUndead.order.targetId,'map-creature-1');
    assert.ok(n.creatureTurns.bonusActionsUsed.includes('player'));
    console.log('Servidumbre inmortal: restos reales pasan a '+(bones?'esqueleto':'zombi')+' aliado; orden gasta acción adicional sin espacio',mobile?'844x390':'1280x720');return;
   }
   if(hex){
    await place('ogre','hostile',['derecha'],5);
    await click(button('Rondas'));
    const magic=frame.locator('.dnd-scene-magic');
    const foe='map-creature-1',readPos=()=>body.evaluate(()=>ForestHorrorGame.gameState.player);
    if(bladeHex){
     const panel=frame.locator('.dnd-invocation-senses');await open(panel);
     await panel.getByLabel('Criatura para invocación').selectOption(foe);
     await click(button('Maldecir con la Espada Maldita (acción adicional)'));
    }else{
     await open(magic);
     await magic.getByLabel('Conjuro de dote').selectOption(nativeHex?'class|hex':'invocation:sign-of-ill-omen|bestow-curse');
     await magic.getByLabel('Participante o blanco').selectOption(foe);
     await magic.getByRole('checkbox',{name:'Confirmo los componentes requeridos',exact:true}).check();
     dialogQueue.push(nativeHex?'5':'2');await rolls([0]);await click(button('Lanzar magia de dote'));
    }
    const old=await dnd(),name=bladeHex?'hexblade-curse':nativeHex?'hex':'bestow-curse';
    assert.ok(old.actors[foe].warlockEffects?.[name],JSON.stringify({events,spell:old.lastSpell}));
    if(nativeHex){
     assert.equal(old.actors[foe].warlockEffects.hex.ability,'wis');
     assert.equal(old.lastSpell.scene.duration,480);
    }
    if(bladeHex){
     assert.equal(old.player.spellcasting.concentration,null);
     assert.equal(old.player.features.capacityUses['class:hexblade-curse'],1);
    }
    if(nativeHex||bladeHex){
     const pass=frame.getByRole('button',{name:/Cerrar ronda/});
     await click(pass);await click(pass);
    }
    const pos=await readPos(),invocations=frame.locator('.dnd-invocation-senses');await open(invocations);
    await invocations.getByLabel('Criatura para invocación').selectOption(foe);
    if(mode.endsWith('maddening')){
     dialogQueue.push('1');
     await click(button('Maldición enloquecedora (acción adicional)'));
     const next=await dnd();
     assert.deepEqual(next.lastHexInvocation?.events,[{id:foe,damage:3},{id:'player',damage:3}]);
     assert.equal(next.actors[foe].hp,old.actors[foe].hp-3);
     assert.equal(next.player.hp,old.player.hp-3);
    }else{
     await click(button('Maldición implacable (acción adicional)'));
     const picker=frame.getByRole('dialog',{name:'Destino de Maldición implacable'});
     await click(picker.getByRole('button',{name:'5 ft derecha en el plano',exact:true}));
     assert.match(await picker.getByRole('status').innerText(),/visible y libre/);
     assert.equal((await dnd()).creatureTurns.bonusActionsUsed?.includes('player')??false,false);
     await click(picker.getByRole('button',{name:'10 ft derecha en el plano',exact:true}));
     await picker.waitFor({state:'detached'});
     const next=await dnd(),to=await readPos();assert.ok(Math.abs((to.x-pos.x)/.3048-10)<1e-5);
     assert.deepEqual(next.actors[foe].mapParticipant.position,old.actors[foe].mapParticipant.position);
    }
    const n=await dnd();
    assert.ok(n.creatureTurns.bonusActionsUsed.includes('player'));
    assert.equal(n.player.features.capacityUses['class:slot:4']??0,bladeHex?0:1);
    console.log('Invocación:',mode,bladeHex?'sobre Espada Maldita real:':nativeHex?'sobre Maleficio real:':'sobre Signo de mal agüero real:',JSON.stringify(n.lastHexInvocation),mobile?'844x390':'1280x720');return;
   }
   if(gift){
    assert.equal((await dnd()).player.hp,1,'fixture: PG iniciales');
    await place('owl','ally',['arriba'],5);
    const invocations=frame.locator('.dnd-invocation-senses');await open(invocations);
    const linked=mode==='gift';
    if(linked){
     await invocations.getByLabel('Criatura para invocación').selectOption('map-creature-1');
     dialogQueue.push(true);await click(button('Vincular a tu familiar'));
     assert.equal((await dnd()).player.chainFamiliarId,'map-creature-1');
    }
    assert.equal(await button('Percibir mediante tu familiar (acción)').count(),0);
    const rests=frame.locator('details.dnd-sheet-details').filter({has:frame.locator('summary').getByText('Descansos',{exact:true})}).last();
    await open(rests);
    await click(button('Confirmar descanso corto'));
    await rolls([0]);await click(button('Gastar un dado de golpe (d8)'));
    const p=(await dnd()).player,mod=Math.floor((p.abilities.con-10)/2);
    assert.equal(p.hp,1+Math.max(0,(linked?8:1)+mod));
    assert.equal(p.hitDice.available,p.hitDice.total-1);
    const labels=await body.evaluate(()=>{const t=FH_DND_BESTIARY_TEXT;return {magic:t.spell,cast:t.cast,components:t.components,confirm:t.confirm};});
    const magic=frame.locator('.dnd-encounter details').filter({has:frame.getByText(labels.magic,{exact:true})});
    await open(magic);
    await magic.locator('select').nth(0).selectOption('feat:magic-initiate|cure-wounds');
    await magic.locator('select').nth(1).selectOption('player');
    for(const label of [labels.components,labels.confirm])await magic.getByLabel(label,{exact:true}).check();
    await rolls([0]);await click(button(labels.cast));
    const healed=await dnd(),wis=Math.floor((p.abilities.wis-10)/2);
    assert.equal(healed.lastSpell?.spellId,'cure-wounds');
    assert.equal(healed.player.hp-p.hp,Math.max(0,(linked?8:1)+wis));
    console.log('Don · familiar vinculado:',linked,'DG:',p.hp-1,'Curar heridas:',healed.player.hp-p.hp,mobile?'844x390':'1280x720');return;
   }
   if(mode==='tomb-explore'){
    const panel=frame.locator('.dnd-expedition');await open(panel);
    const traps=panel.locator('details').filter({hasText:'Resolver trampa o peligro'});
    await open(traps);
    await traps.getByLabel('Salvación del peligro').selectOption('none');
    await traps.getByLabel('Tipo de daño 1').selectOption('fire');
    await traps.getByLabel('Daño antes de salvación y resistencias 1').fill('5');
    await traps.getByLabel('El DM confirma que el peligro afecta a mi personaje').check();
    const hp=(await dnd()).player.hp;
    dialogQueue.push(true);await click(button('Resolver daño del peligro'));
    let n=await dnd();
    assert.ok(Number.isFinite(n.player.tombOfLevistus?.endMinute),JSON.stringify({events,state:n.player.tombOfLevistus,report:await traps.getByRole('status').innerText()}));
    assert.equal(n.creatureTurns,undefined);
    assert.equal(n.player.temporaryHp,75);
    assert.equal(n.player.hp,hp);
    await traps.getByLabel('El DM confirma que el peligro afecta a mi personaje').check();
    await click(button('Resolver daño del peligro'));
    n=await dnd();assert.equal(n.player.temporaryHp,65);
    await click(button('Esperar 1 min'));
    await body.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    n=await dnd();assert.equal(n.player.tombOfLevistus,undefined);
    assert.equal(n.player.temporaryHp,0);assert.equal(n.player.conditions.includes('incapacitated'),false);
    console.log('Tumba fuera de Rondas: 80→75 por fuego inicial, 75→65 en golpe posterior, caduca con el tiempo de juego',mobile?'844x390':'1280x720');return;
   }
   if(flies||tomb){
    await place(flies?'goblin':'ogre',flies?'ally':'hostile',['arriba','derecha'],5);
    const pass=frame.getByRole('button',{name:/Cerrar ronda/});
    await click(button('Rondas'));
    if(flies){
     const hp=(await dnd()).actors['map-creature-1'].hp;
     const invocations=frame.locator('.dnd-invocation-senses');await open(invocations);
     await click(button('Activar Manto de moscas (acción adicional)'));
     let n=await dnd();assert.equal(n.actors['map-creature-1'].hp,hp);
     assert.equal(n.player.features.capacityUses['invocation:cloak-of-flies'],1);
     await click(pass);n=await dnd();
     assert.equal(n.actors['map-creature-1'].hp,hp-3,JSON.stringify({e:n.lastTraitEvent,pos:n.actors['map-creature-1'].mapParticipant.position}));
     await click(pass);await open(invocations);await click(button('Disipar Manto de moscas (acción adicional)'));
     assert.equal((await dnd()).player.cloakOfFlies,undefined);await click(pass);
     assert.equal((await dnd()).actors['map-creature-1'].hp,hp-3);
    }else{
     const hp=(await dnd()).player.hp;
     await click(pass);await open(panel);
     await panel.getByLabel('Ataque de la criatura del turno',{exact:true}).selectOption('action-0');
     await panel.getByLabel('Blanco del ataque de criatura',{exact:true}).selectOption('player');
     dialogQueue.push(true);await rolls([.85,0,0]);
     await click(panel.getByRole('button',{name:'Ejecutar ataque de criatura'}));
     let n=await dnd();assert.ok(n.player.tombOfLevistus,JSON.stringify({events,strike:n.lastEncounterAction}));
     assert.equal(n.player.temporaryHp,80-n.lastEncounterAction.damage);
     assert.equal(n.player.hp,hp);
     assert.ok(n.player.conditions.includes('incapacitated'));
     await click(pass);assert.ok((await dnd()).player.tombOfLevistus);
     await click(pass);n=await dnd();assert.equal(n.player.tombOfLevistus,undefined);
     assert.equal(n.player.temporaryHp,0);
     assert.equal(n.player.conditions.includes('incapacitated'),false);
    }
    console.log((flies?'Manto de moscas: el aliado pierde 3 PG al empezar su turno, sin daño al activar ni después de disipar':'Tumba de Levistus: reacción, PG temporales absorben el golpe y el hielo cae al final del siguiente turno propio'),mobile?'844x390':'1280x720');return;
   }
   if(depths||freedom){
    await place('goblin','ally',['arriba'],25);
    const magic=frame.locator('.dnd-scene-magic'),motion=frame.locator('.dnd-tactical-movement');
    if(freedom){
     await click(button('Rondas'));
     const grapple=frame.locator('.dnd-grapple');await open(grapple);
     await click(button('El DM confirma el agarre'));
     assert.ok((await dnd()).player.conditions.includes('grappled'));
    }
    await open(magic);
    const spell=depths?'water-breathing':'freedom-of-movement';
    await magic.getByLabel('Conjuro de dote',{exact:true}).selectOption('feat:eldritch-adept|'+spell);
    const components=magic.getByRole('checkbox',{name:'Confirmo los componentes requeridos',exact:true});
    await components.check();
    if(depths)dialogQueue.push('1,2',true);
    await click(button('Lanzar magia de dote'));
    let n=await dnd();
    assert.equal(n.player.features.capacityUses?.['feat:eldritch-adept:'+spell],1,JSON.stringify({events,output:await magic.getByRole('status').innerText(),spell:n.lastSpell}));
    assert.equal(n.player.features.capacityUses['class:slot:4']??0,0);
    assert.equal(n.player.spellcasting.concentration,null);
    if(depths){
     assert.ok(n.actors['map-creature-1'].warlockEffects[spell]);
     await open(motion);
     assert.match(await motion.innerText(),/Nado: 30 ft/);
     await click(button('Marcar o quitar agua en mi casilla · DM'));
     assert.equal((await dnd()).waterGround.length,1);
    }else{
     await open(motion);
     dialogQueue.push(true);await click(button('Zafarte con Libertad de movimiento (5 ft)'));
     n=await dnd();assert.equal(n.player.conditions.includes('grappled'),false);
     assert.equal(n.creatureTurns.tacticalMovement.escapeFeet,5);
     assert.equal(n.creatureTurns.actionsUsed.filter(id=>id==='player').length,1);
    }
    console.log((depths?'Don de las profundidades: nado y respiración propia, respiración a dos blancos, sin espacio':'Escape del embaucador: se zafa por 5 ft sin tirar ni gastar otra acción'),mobile?'844x390':'1280x720');return;
   }
   if(shroud){
    await place("goblin","ally",["arriba"],25);
    const resources=(await dnd()).player.features.capacityUses;
    const out=await body.evaluate(()=>({spell:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,
     confirm:FH_DND_BESTIARY_TEXT.confirm,target:FH_DND_TEXT?.selectTarget||FH_DND_BESTIARY_TEXT.confirm,slot:FH_DND_BESTIARY_TEXT.slot}));
    const p=frame.locator('.dnd-encounter details').filter({has:frame.getByLabel(out.spell,{exact:true})});await open(p);
    let before=null;
    for(let i=0;i<2;i++){
     await open(p);
     await p.getByLabel(out.spell,{exact:true}).selectOption({label:'Invisibilidad · Manto de sombras (sin espacio)'});
     await p.getByLabel(out.target,{exact:true}).selectOption('player');
     await p.getByLabel(out.slot,{exact:true}).fill('2');
     await p.getByRole('checkbox',{name:out.components,exact:true}).check();
     await p.getByRole('checkbox',{name:out.confirm,exact:true}).check();
     await click(p.getByRole('button',{name:out.cast,exact:true}));
     const n=await dnd(),id=n.player.spellVeil?.actionId;
     assert.ok(id&&id!==before,JSON.stringify({spell:n.lastSpell,events}));before=id;
     assert.equal(n.player.spellcasting.concentration.spellId,'invisibility');
     assert.deepEqual(n.player.features.capacityUses,resources);
    }
    console.log('Manto de sombras: dos Invisibilidades con concentración y sin gastar espacios',mobile?'844x390':'1280x720');return;
   }
   if(smite){
    const knock=mode==='smite';
    await place('ogre','hostile',['arriba','derecha'],5);
    const arms=frame.locator('.dnd-arms');await open(arms);
    await click(button('Guardar mano principal'));
    const senses=frame.locator('.dnd-invocation-senses');await open(senses);
    await senses.getByLabel('Forma del arma del Pacto',{exact:true}).selectOption('longsword');
    await click(button('Manifestar arma del Pacto'));
    await click(button('Rondas'));await click(frame.getByRole('button',{name:/Cerrar ronda/}));
    const hp=(await dnd()).actors['map-creature-1'].hp;
    dialogQueue.push(true,true,knock);await rolls([.85,0,0,0,0,0,0]);
    await click(button('Alejar criatura del turno'));
    const n=await dnd(),attack=n.lastOpportunity?.attack;
    assert.ok(attack?.smite,JSON.stringify({attack,events,turn:n.creatureTurns}));
    assert.equal(attack.smite.prone,knock);
    assert.equal(attack.smite.damage,5);
    assert.equal(n.actors['map-creature-1'].hp,hp-attack.damage);
    assert.equal(n.actors['map-creature-1'].conditions.includes('prone'),knock);
    assert.equal(n.player.features.capacityUses['class:slot:4'],1);
    assert.ok(n.creatureTurns.reactionsUsed.includes('player'));
    console.log('Castigo sobrenatural al salir del alcance: un espacio de Pacto, 5 PG de fuerza y derribo '+(knock?'aceptado':'rechazado'),mobile?'844x390':'1280x720');return;
   }
   if(pact){
    await place('goblin','ally',['arriba'],25);
    const attackPanel=frame.locator('.dnd-action-panel');
    await attackPanel.locator('select').first().selectOption('dagger');
    const senses=frame.locator('.dnd-invocation-senses');await open(senses);
    await senses.getByLabel('Forma del arma del Pacto',{exact:true}).selectOption('longsword');
    if(mode==='pact-reopen')await click(button('Rondas'));
    if(mode==='pact-reopen')await open(senses);
    await click(button('Manifestar arma del Pacto'));
    let n=await dnd();assert.equal(n.player.pactWeaponId,'dnd-pact-weapon',JSON.stringify({status:await senses.getByRole('status').innerText()}));
    assert.equal(n.player.hands.filter(Boolean).length,2);
    if(mode==='pact-reopen'){
     const before=n;
     await reopen();n=await dnd();
     assert.equal(n.player.pactWeaponId,'dnd-pact-weapon');
     assert.deepEqual(n.player.hands,before.player.hands);
     assert.equal(n.player.activeAttackId,'dnd-pact-weapon');
     assert.equal(n.player.inventory.items.filter(i=>i.id==='dnd-pact-weapon').length,1);
     assert.deepEqual(n.creatureTurns.actionsUsed,before.creatureTurns.actionsUsed);
     const pass=frame.getByRole('button',{name:/Cerrar ronda/});
     await click(pass);await click(pass);
    }

    const out=await body.evaluate(()=>({spell:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,
     confirm:FH_DND_BESTIARY_TEXT.confirm,target:FH_DND_TEXT?.selectTarget||FH_DND_BESTIARY_TEXT.confirm,slot:FH_DND_BESTIARY_TEXT.slot}));
    const p=frame.locator('.dnd-encounter details').filter({has:frame.getByLabel(out.spell,{exact:true})});await open(p);
    await p.getByLabel(out.spell,{exact:true}).selectOption('class|invisibility');
    await p.getByLabel(out.target,{exact:true}).selectOption('player');
    await p.getByLabel(out.slot,{exact:true}).fill('4');
    await click(p.getByRole('checkbox',{name:out.components,exact:true}));await click(p.getByRole('checkbox',{name:out.confirm,exact:true}));
    await click(p.getByRole('checkbox',{name:'Usar el arma del Pacto como foco arcano',exact:true}));
    await click(p.getByRole('button',{name:out.cast,exact:true}));
    n=await dnd();assert.equal(n.lastSpell?.pactFocus,true,JSON.stringify(n.lastSpell));assert.ok(n.player.spellVeil);
    console.log('Arma del Pacto mejorada se manifiesta y sirve de foco de Invisibilidad con ambas manos ocupadas',mobile?'844x390':'1280x720');return;
   }
   if(lance){
    await place('ogre','hostile',['arriba'],25);await click(button('Rondas'));
    const pass=frame.getByRole('button',{name:/Cerrar ronda/});
    const out=await body.evaluate(()=>({spell:FH_DND_BESTIARY_TEXT.spell,cast:FH_DND_BESTIARY_TEXT.cast,components:FH_DND_BESTIARY_TEXT.components,
     confirm:FH_DND_BESTIARY_TEXT.confirm,target:FH_DND_TEXT?.selectTarget||FH_DND_BESTIARY_TEXT.confirm}));
    const p=frame.locator('.dnd-encounter details').filter({has:frame.getByLabel(out.spell,{exact:true})});
    await open(p);
    await p.getByLabel(out.spell,{exact:true}).selectOption('class|eldritch-blast');
    await p.getByLabel(out.target,{exact:true}).selectOption('map-creature-1');
    await click(p.getByRole('checkbox',{name:out.components,exact:true}));await click(p.getByRole('checkbox',{name:out.confirm,exact:true}));
    dialogQueue.push(true);await rolls([.85,0,.85,0]);await click(p.getByRole('button',{name:out.cast,exact:true}));
    const n=await dnd();assert.equal(n.lastSpell?.events.filter(e=>e.lethargyUntilRound).length,1,JSON.stringify(n.lastSpell));
    const speed=()=>body.evaluate(()=>FHDndCombat.movementSpeed(ForestHorrorGame.gameState.dnd.actors['map-creature-1']));
    assert.equal(await speed(),30);
    for(let x=0;x<2;x++)await click(pass);assert.equal(await speed(),30);
    await click(pass);assert.equal(await speed(),40);
    console.log('Lanza del letargo: 40→30 ft y vuelve a 40 al cerrar el siguiente turno propio',mobile?'844x390':'1280x720');return;
   }
   await place('goblin','hostile',['derecha'],5);
   await place('ogre','hostile',['arriba'],25);
   const gear=frame.locator('.dnd-fantasy-gear');await open(gear);
   await gear.getByLabel('Nombre del arma ficticia').fill('Objeto de pólvora de tablero');
   await gear.getByLabel('Cantidad de dados de daño').fill('1');
   await gear.getByLabel('Dado de daño del juego').selectOption('6');
   await gear.getByLabel('Alcance normal en ft').fill('35');
   await gear.getByLabel('Alcance largo en ft').fill('70');
   await gear.getByLabel('Unidades de munición ficticia').fill('2');await click(gear.getByLabel('Propiedad Cargar',{exact:true}));
   dialogQueue.push(true);await click(button('Entregar ficha de arma ficticia (DM)'));
   let state=await dnd();assert.ok(state.player.attacks.some(w=>w.id==='dnd-fantasy-powder'),JSON.stringify({event:events.at(-1),result:await gear.getByRole('status').innerText()}));
   const arms=frame.locator('.dnd-arms');await open(arms);
   await click(button('Guardar mano principal'));
   await arms.getByLabel('Elige arma para mano principal',{exact:true}).selectOption('dnd-fantasy-powder');
   await click(button('Desenfundar mano principal'));
   state=await dnd();assert.equal(state.player.activeAttackId,'dnd-fantasy-powder');
   const bonus=await body.evaluate(()=>({profile:FHDndSheet.attack(ForestHorrorGame.gameState.dnd.player).attackBonus,base:FHDndSheet.modifier(ForestHorrorGame.gameState.dnd.player.abilities.dex)}));
   assert.equal(bonus.profile-bonus.base,enabled?3:0);
   const p=frame.locator('.dnd-action-panel'),target=p.locator('select').nth(1),attack=p.getByRole('button',{name:'Atacar (F)'});
   await click(button('Rondas'));await target.selectOption('map-creature-2');
   const hp=(await dnd()).actors['map-creature-2'].hp;
   await rolls([.85,0,0]);await click(attack);
   const n=await dnd();assert.equal(n.player.inventory.items.find(i=>i.id==='dnd-fantasy-ammo').quantity,1);
   if(enabled){
    assert.ok(n.actors['map-creature-2'].hp<hp);
    assert.ok(await attack.isEnabled());
    await rolls([.85,0]);await click(attack);
    assert.equal((await dnd()).player.inventory.items.find(i=>i.id==='dnd-fantasy-ammo')?.quantity??0,0);
    assert.ok(await attack.isDisabled());
   }else{
    assert.equal(n.actors['map-creature-2'].hp,hp);
    assert.ok(await attack.isDisabled());
   }
   console.log((enabled?'Artillero: competencia, hostil cercano sin desventaja, Cargar no impide el segundo ataque y gasta saldo real':'Control: sin competencia, desventaja por hostil cercano y Cargar impide segundo ataque'),mobile?'844x390':'1280x720');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
