'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {input}=require('./dnd-progression.test.cjs');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json');
const base=process.argv[2]||'http://127.0.0.1:8917/';
(async()=>{
 const mobile=!!process.env.DND_TEST_MOBILE;
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(base.startsWith('https:')&&process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[])]});
 try{
  for(const id of ['healer','alert','control'].filter(x=>!process.argv[3]||x===process.argv[3])){
   const prompts=[];let answers=[];
   const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile,ignoreHTTPSErrors:true});
   page.setDefaultTimeout(17000);
   page.on('dialog',async d=>{
    prompts.push(d.message());const a=answers.shift();
    if(typeof a==="string"||a===true)await d.accept(typeof a==="string"?a:undefined);else await d.dismiss();
   });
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
   const b=input('fighter',4);b.name='Prueba de '+id;
   b.progression.advancements[4]={kind:'feat',feat:{id:id==='control'?'healer':id,choices:{}}};
   await page.evaluate(({b,map})=>{
    const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
    p.inventory.coins={pp:0,gp:5,ep:0,sp:0,cp:0};
    FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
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
   const waitRound=frame.getByRole('button',{name:/Cerrar ronda/});
   const panel=frame.locator('.dnd-map-participants');
   const place=async(species,relation,choices)=>{
    await open(panel);
    await panel.getByLabel('Criatura de D&D',{exact:true}).selectOption(species);
    await panel.getByLabel('Relación de la criatura',{exact:true}).selectOption(relation);
    await click(panel.getByRole('button',{name:'Colocar criatura en el mapa'}));
    const picker=frame.getByRole('dialog',{name:'Colocar criatura del mapa'});
    for(const dir of choices){
     await click(picker.getByRole('button',{name:'5 ft '+dir+' en el plano',exact:true}));
     if(!await picker.count())break;
    }
    await picker.waitFor({state:'detached'});await menu();await open(panel);
   };
   const healer=id==='healer';
   await place(healer?'goblin':'ogre','neutral',['arriba']);
   const combat=frame.locator('.dnd-action-panel'),target=combat.locator('select').nth(1),attack=combat.getByRole('button',{name:'Atacar (F)'});
   await target.selectOption('map-creature-1');
   if(healer){
    const section=frame.locator('.dnd-healer');await open(section);
    const status=section.getByRole('status'),purchase=section.getByRole('button',{name:/Comprar kit de sanador/}),
     aid=section.getByRole('button',{name:'Estabilizar con el kit'}),heal=section.getByRole('button',{name:'Curar con el kit'});
    assert.ok(await aid.isDisabled());
    await click(purchase);assert.match(await section.innerText(),/Usos del kit: 10/);
    await click(purchase);assert.match(await status.innerText(),/Faltan 5 PO/);
    await click(button('Rondas'));
    await rolls([.9,.99]);await click(attack);
    assert.equal(await target.locator('option[value="map-creature-1"]').count(),0);
    assert.ok(await aid.isDisabled(),'el ataque gastó la acción');
    await click(waitRound);
    await section.getByLabel('Paciente',{exact:true}).selectOption('map-creature-1');
    await click(aid);assert.match(await status.innerText(),/No se aplicó/);
    await section.getByRole('checkbox',{name:/paciente a 0 PG sigue vivo/}).check();
    await click(aid);assert.match(await status.innerText(),/Estabilización: 1 PG/);
    assert.match(await section.innerText(),/Usos del kit: 9/);
    await click(button('Exploración'));
    await rolls([0]);await click(heal);assert.match(await status.innerText(),/Curación: 6 PG.*dado 1 \+ 4 \+ 2 DG/);
    await click(button('Rondas'));await target.selectOption('map-creature-1');
    await rolls([.9,0]);await click(attack);await click(button('Exploración'));
    await click(heal);assert.match(await status.innerText(),/No se aplicó/);
    assert.match(await section.innerText(),/Usos del kit: 8/);
    await click(section.getByRole('button',{name:'Confirmar descanso del paciente'}));
    await rolls([0]);await click(heal);assert.match(await status.innerText(),/Curación: 4 PG/);
   }else{
    const alert=id==='alert';
    await panel.getByRole('checkbox',{name:/no detectó la emboscada/}).check();
    await rolls([.45,.75]);await click(panel.getByRole('button',{name:'Tirar iniciativa y empezar combate'}));
    const initiative=panel.locator('.dnd-initiative-result');
    const canMove=()=>body.evaluate(()=>FHDndCombatSession.canMove());
    if(alert){
     assert.match(await initiative.innerText(),/Tu personaje: 10 \+ 2 \+ 5 Alerta = 17.*Alerta: no te sorprenden/);
     assert.match(await panel.innerText(),/Turno: tu personaje/);
     assert.ok(await canMove());assert.ok(await attack.isEnabled());
     await click(waitRound);
    }else{
     assert.match(await initiative.innerText(),/Tu personaje: 10 \+ 2 = 12.*Sorprendido/);
     assert.ok(!await canMove());
     assert.equal(await body.evaluate(()=>FHDndCombatSession.canReact('player')),false);
    }
    await panel.getByLabel('Ataque de la criatura del turno').selectOption('action-0');
    await panel.getByLabel('Blanco del ataque de criatura').selectOption('player');
    await panel.getByRole('checkbox',{name:/no ve a este atacante/}).check();
    await rolls([.30,.85,0,0]);await click(panel.getByRole('button',{name:'Ejecutar ataque de criatura'}));
    const result=await panel.getByRole('status').innerText();
    assert.match(result,alert?/Tirada: 7\. Fallo/:/Tirada: 7 y 18\. Impacto: 6 PG/);
    if(!alert){
     await click(waitRound);assert.ok(await attack.isDisabled());assert.ok(!await canMove());
     await click(waitRound);assert.ok(await canMove());
    }
   }
   console.log((mobile?'844×390 táctil emulado':'1280×720 escritorio')+': '+id+' verificado en partida real');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
