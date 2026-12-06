'use strict';
// Two Chromium contexts exercise genuine UI. Firestore itself is covered by the emulator test.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const map=require('../forest-horror/maps/DEMO_DnD_Iluminacion.json'),{input}=require('./dnd-progression.test.cjs');
const base=new URL(process.argv[2]||'http://127.0.0.1:8965/').href;
const releaseId='11111111-1111-4111-a111-111111111111';
(async()=>{
 const {nextEncounter,decodeEncounter,validStep}=await import('../portal/dnd-encounter.js');
 const browser=await chromium.launch({executablePath:process.env.LUMEN_CHROMIUM_PATH||undefined,
  args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 let stored=null,requested=null,pilot=null,stepAttempts=0;const pages=[];
 const room=async(uid,mobile=false)=>{
  const c=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:720},hasTouch:mobile}),page=await c.newPage();
  await page.route('**/*',r=>{
   const url=r.request().url();
   if(url===base+'portal/__encounter_test')return r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="./portal.css"><main class="game-room"></main>'});
   if(url.startsWith(base)||url.startsWith('data:'))return r.continue();
   if(url.includes('/three')&&url.endsWith('.js'))return r.fulfill({path:path.resolve(__dirname,'../juego/assets/vendor/three.min.js'),contentType:'application/javascript'});
   return r.abort();
  });
  await page.addInitScript(mobile=>{
   localStorage.setItem('fh_editor_help_seen_v2','1');
   const random=Math.random;Math.random=()=>window.testSceneDice?.length?window.testSceneDice.shift():random();
   if(mobile)Element.prototype.requestFullscreen=()=>Promise.reject(new Error('fullscreen unavailable in test'));
  },mobile);
  await page.exposeFunction('fixtureRead',()=>stored&&decodeEncounter(stored));
  await page.exposeFunction('fixtureReadRequest',()=>requested);
  const distribute=()=>Promise.all(pages.map(p=>p.evaluate(v=>window.receiveAction?.(v),requested)));
  await page.exposeFunction('fixtureSubmit',async(rev,targetId)=>{
   assert.equal(uid,'player');assert.equal(stored.revision,rev);assert.equal(requested,null);
   requested={requestId:'test',uid,targetId,baseRevision:rev,status:'pending'};await distribute();
  });
  await page.exposeFunction('fixtureResolve',async(id,state)=>{
   assert.equal(uid,'dm');assert.equal(requested.requestId,id);
   assert.equal(requested.status,'pending');
   assert.ok(state.creatures.some(x=>x.id===requested.targetId&&x.grappled));
   stored=nextEncounter(stored,requested.baseRevision,state);
   const decoded=decodeEncounter(stored);
   requested={...requested,status:'applied'};
   await Promise.all(pages.map(p=>p.evaluate(v=>window.receiveEncounter?.(v),decoded)));
   await distribute();
  });
  await page.exposeFunction('fixtureReadPilot',()=>pilot);
  await page.exposeFunction('fixtureBindPilot',async key=>{
   assert.equal(uid,'dm');pilot={uid:requested.uid,key};
   await Promise.all(pages.map(p=>p.evaluate(v=>window.receivePilot?.(v),pilot)));
  });
  await page.exposeFunction('fixtureSubmitStep',async(rev,direction)=>{
   assert.equal(uid,pilot.uid);assert.equal(stored.revision,rev);
   requested={requestId:'step',kind:'step',uid,targetId:direction,baseRevision:rev,status:'pending'};
   await distribute();
  });
  await page.exposeFunction('fixtureResolveStep',async(id,key,state)=>{
   assert.equal(uid,'dm');assert.equal(id,requested.requestId);assert.equal(key,pilot.key);
   assert.equal(validStep(decodeEncounter(stored).state,state,requested.targetId),true);
   assert.equal(state.creatures.find(c=>c.id==='map-creature-1').grappled,false,'Salir del alcance termina el agarre antes de publicar');
   if(++stepAttempts===1)throw Error('simulated failure before commit');
   stored=nextEncounter(stored,requested.baseRevision,state);requested={...requested,status:'applied'};
   await Promise.all(pages.map(p=>p.evaluate(v=>window.receiveEncounter?.(v),decodeEncounter(stored))));await distribute();
  });
  await page.exposeFunction('fixturePublish',async(rev,state)=>{
   assert.equal(uid,'dm');stored=nextEncounter(stored,rev,state)||stored;
   const decoded=decodeEncounter(stored);
   await Promise.all(pages.map(p=>p.evaluate(v=>window.receiveEncounter?.(v),decoded)));
   return stored.revision;
  });
  pages.push(page);
  await page.goto(base+'portal/__encounter_test');
  const mount=()=>page.evaluate(async({map,uid,releaseId})=>{
   const {mountGameRoom}=await import('./game-room.js');
   const loaded={context:{rulesetId:'dnd',ownerUid:'dm',uid},session:{roomId:'A'.repeat(32),releaseId,status:'open'},
    payload:{mapName:'Mapa de ensayo',revision:1,project:map}};
   window.disposeFixtureRoom=await mountGameRoom({element:document.querySelector('main'),campaignId:'a'.repeat(20),
    store:{load:async(_cid,validate)=>{validate(map);return loaded;},watch:(_cid,_ctx,_s,close)=>{window.closeFixtureRoom=close;return ()=>{};},
     watchEncounter:(_cid,_ctx,_s,receive)=>{window.receiveEncounter=receive;void window.fixtureRead().then(receive);return ()=>{window.receiveEncounter=null;};},
     publishEncounter:(_cid,_ctx,_s,rev,state)=>window.fixturePublish(rev,state),
     watchGrapple:(_cid,_ctx,_s,receive)=>{window.receiveAction=receive;void window.fixtureReadRequest().then(receive);return ()=>{window.receiveAction=null;};},
     submitGrapple:(_cid,_ctx,_s,rev,target)=>window.fixtureSubmit(rev,target),
     resolveGrapple:(_cid,_ctx,_s,id,state)=>window.fixtureResolve(id,state),
     watchPilot:(_cid,_ctx,_s,receive)=>{window.receivePilot=receive;void window.fixtureReadPilot().then(receive);return ()=>{window.receivePilot=null;};},
     bindPilot:(_cid,_ctx,_s,key)=>window.fixtureBindPilot(key),
     submitStep:(_cid,_ctx,_s,rev,direction)=>window.fixtureSubmitStep(rev,direction),
     resolveStep:(_cid,_ctx,_s,id,key,state)=>window.fixtureResolveStep(id,key,state)}});
  },{map,uid,releaseId});
  await mount();page.mountFixtureRoom=mount;
  await page.waitForFunction(()=>document.querySelector('main > button')?.disabled===false);
  return page;
 };
 try{
  const guest=await room('player',true),host=await room('dm');
  await guest.locator('.dnd-shared-encounter summary').tap();
  assert.equal(await guest.getByRole('button',{name:'Compartir estado del encuentro'}).count(),0);
  const shell=host.frameLocator('main > iframe'),f=host.frames().find(f=>f.url().includes('lumenPlayer=1'));
  const b=input('fighter',4);b.name='Ensayo Taberna';b.progression.advancements[4]={kind:'feat',feat:{id:'tavern-brawler',choices:{ability:'str'}}};
  await f.evaluate(b=>{
   const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
   FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
  },b);
  await host.getByRole('button',{name:'Entrar al mapa',exact:true}).click();
  const creator=shell.locator('#fh-dnd-guided-creator');
  await creator.locator('.dnd-saved-characters > summary').click();
  await creator.getByRole('button',{name:'Jugar con esta ficha',exact:true}).click();
  await f.waitForFunction(()=>preview3DRunning,null,{timeout:55000});
  const scene=shell.frameLocator('#play3dFrame'),button=name=>scene.getByRole('button',{name,exact:true});
  const catalog=await scene.locator('body').evaluate(()=>({
    count:Object.keys(FHDndFeats.catalog).length,
    chromatic:FH_DND_EXPANDED_FEAT_TEXT.names['gift-of-the-chromatic-dragon'],
    expandedUI:typeof FHDndExpandedFeatUI.mount
  }));
  assert.deepEqual(catalog,{count:105,chromatic:'Don del dragón cromático',expandedUI:'function'});
  const menu=async()=>{
   const tab=scene.getByRole('tab',{name:'Estado',exact:true});
   if(!await tab.isVisible())await scene.locator('#fhMenuToggle').click();
   if(await tab.getAttribute('aria-selected')!=='true')await tab.click();
  };
  const panel=scene.locator('.dnd-map-participants');
  const open=async()=>{if(await panel.getAttribute('open')===null)await panel.locator('summary').first().click();};
  await menu();await open();
  await panel.getByLabel('Criatura de D&D',{exact:true}).selectOption('goblin');
  await panel.getByLabel('Relación de la criatura',{exact:true}).selectOption('neutral');
  await panel.getByRole('button',{name:'Colocar criatura en el mapa'}).click();
  const picker=scene.getByRole('dialog',{name:'Colocar criatura del mapa'});
  await picker.getByRole('button',{name:'5 ft arriba en el plano',exact:true}).click();
  await picker.waitFor({state:'detached'});
  await menu();await open();
  const action=scene.locator('.dnd-action-panel');
  await action.locator('select').nth(1).selectOption('map-creature-1');
  await button('Rondas').click();
  await panel.getByLabel('El DM confirma una mano libre').click();
  await panel.getByLabel('Defensa de la criatura').selectOption('acrobatics');
  const roll=panel.getByRole('button',{name:'Agarrar como acción adicional'}),rolls=values=>scene.locator('body').evaluate((_,v)=>{window.testSceneDice=v;},values);
  assert.equal(await roll.isDisabled(),true);
  const summary=host.locator('.dnd-shared-encounter summary');
  await summary.click();
  host.once('dialog',d=>d.accept());await host.getByRole('button',{name:'Compartir estado del encuentro'}).click();
  await guest.getByRole('combobox',{name:'Criatura para la solicitud de agarre'}).selectOption('map-creature-1');
  await guest.getByRole('button',{name:'Solicitar agarre de Taberna'}).tap();
  await host.getByText(/Solicitud de agarre: map-creature-1/).waitFor();
  await summary.click();
  await menu();await open();
  await action.locator('select').first().selectOption('improvised-bludgeoning');
  await rolls([.8,0]);await action.getByRole('button',{name:'Atacar (F)'}).click();
  assert.equal(await roll.isDisabled(),false);
  await rolls([.75,.25]);await roll.click();
  assert.match(await panel.getByRole('status').innerText(),/La criatura queda Agarrada/);
  await host.locator('.dnd-shared-encounter summary').click();
  host.once('dialog',d=>d.accept());await host.getByRole('button',{name:'Confirmar agarre resuelto'}).click();
  await guest.locator('.dnd-shared-encounter pre').filter({hasText:/goblin.*Agarrado/}).waitFor();
  await guest.getByText(/El DM confirmó el agarre/).waitFor();
  assert.match(await host.locator('.dnd-shared-encounter pre').innerText(),/goblin.*Agarrado/);
  assert.equal(stored.revision,2);
  const initial=decodeEncounter(stored).state.pilotPosition;
  assert.ok(initial);
  // Enter the actual guest scene before binding, using a separate local character.
  const guestShell=guest.frameLocator('main > iframe'),guestFrame=guest.frames().find(f=>f.url().includes('lumenPlayer=1'));
  const localCharacter=input('fighter',4);localCharacter.name='Ficha local del invitado';
  await guestFrame.evaluate(b=>{
   const p=FHDndCreatorModel.create(b,FH_DND_RULES_TEXT).character;
   FHDndCharacterManager.registry(localStorage).upsert({name:p.name,character:p});
  },localCharacter);
  const guestSummary=guest.locator('.dnd-shared-encounter summary');await guestSummary.tap();
  await guest.getByRole('button',{name:'Entrar al mapa',exact:true}).tap();
  const landscape=guestShell.locator('#play3dLandscapeStart');if(await landscape.isVisible())await landscape.tap();
  const guestCreator=guestShell.locator('#fh-dnd-guided-creator');
  await guestCreator.locator('.dnd-saved-characters > summary').tap();
  await guestCreator.getByRole('button',{name:'Jugar con esta ficha',exact:true}).tap();
  await guestFrame.waitForFunction(()=>preview3DRunning,null,{timeout:55000});
  const guestScene=()=>guestFrame.childFrames().find(f=>f.url()==='about:srcdoc');
  const readMarker=()=>guestScene().evaluate(()=>FHDndRoomPilotVisual.position());
  const waitMarker=p=>guestScene().waitForFunction(want=>JSON.stringify(FHDndRoomPilotVisual.position())===JSON.stringify(want),p,{timeout:10000});
  const localState=()=>guestScene().evaluate(()=>({
   point:FHDndCombatSession.tacticalPoint(),
   who:FHDndCombatSession.getStatus().characterId,
   dnd:structuredClone(ForestHorrorGame.gameState.dnd)
  }));
  const guestOriginal=await localState();
  assert.equal(await readMarker(),null);
  await guestSummary.tap();
  const step=guest.getByRole('button',{name:'Pedir paso de hasta 5 ft'});
  assert.equal(await step.isDisabled(),true);
  host.once('dialog',d=>d.accept());await host.getByRole('button',{name:'Vincular ficha abierta al último solicitante'}).click();
  await waitMarker(initial);
  await guest.getByRole('combobox',{name:'Dirección del paso'}).selectOption('derecha');
  await step.tap();
  await host.getByText('Paso solicitado: derecha.').waitFor();
  host.once('dialog',d=>d.accept());await host.getByRole('button',{name:'Ejecutar paso en el motor'}).click();
  await host.getByText(/No se aplicó/).waitFor({timeout:10000});
  assert.equal(stepAttempts,1);assert.equal(stored.revision,2);assert.deepEqual(await readMarker(),initial);
  const readPoint=()=>shell.frameLocator('#play3dFrame').locator('body').evaluate(()=>FHDndCombatSession.tacticalPoint());
  const moved=await readPoint();assert.ok(moved.x>initial.x);
  await host.reload({waitUntil:'domcontentloaded'});
  await host.mountFixtureRoom();
  await host.getByRole('button',{name:'Entrar al mapa',exact:true}).click();
  await creator.locator('.dnd-saved-characters > summary').click();
  await creator.getByRole('button',{name:'Jugar con esta ficha',exact:true}).click();
  const reopened=host.frames().find(f=>f.url().includes('lumenPlayer=1'));
  await reopened.waitForFunction(()=>preview3DRunning,null,{timeout:55000});
  assert.deepEqual(await readPoint(),moved);
  const restored=await shell.frameLocator('#play3dFrame').locator('body').evaluate(async()=>{
    const {projectEncounter}=await import(new URL('portal/dnd-encounter.js',document.baseURI).href);
    return projectEncounter(ForestHorrorGame.gameState.dnd,FHDndCombatSession.tacticalPoint());
  });
  const receipt=await host.evaluate(()=>JSON.parse(Object.entries(sessionStorage).find(([k])=>k.includes('dnd-step'))?.[1]??'null'));
  assert.ok(receipt,'Se conserva el recibo de la solicitud pendiente');
  assert.deepEqual(restored,receipt.state);
  await host.locator('.dnd-shared-encounter summary').click();
  await host.getByText('Paso solicitado: derecha.').waitFor();
  host.once('dialog',d=>d.accept());await host.getByRole('button',{name:'Ejecutar paso en el motor'}).click();
  await guest.getByText(/Paso aplicado/).waitFor({timeout:10000});
  assert.deepEqual(await readPoint(),moved);
  assert.equal(stepAttempts,2);
  const destination=decodeEncounter(stored).state.pilotPosition;
  assert.ok(destination.x>initial.x);assert.equal(stored.revision,3);
  assert.equal(await guest.locator('.dnd-shared-encounter pre').innerText(),await host.locator('.dnd-shared-encounter pre').innerText());
  await waitMarker(destination);
  assert.deepEqual(await localState(),guestOriginal,'El marcador no modifica la ficha, la posición ni el turno local');
  const linked=pilot;
  await guest.evaluate(()=>window.receivePilot(null));await waitMarker(null);
  await guest.evaluate(p=>window.receivePilot(p),linked);await waitMarker(destination);
  const clearedOnClose=await guest.evaluate(()=>{
    const visual=document.querySelector('main > iframe').contentDocument.getElementById('play3dFrame').contentWindow.FHDndRoomPilotVisual;
    window.closeFixtureRoom();
    return visual.position()===null;
  });
  assert.equal(clearedOnClose,true);
  assert.equal(await guest.locator('.dnd-shared-encounter').isHidden(),true);
  console.log('Dos clientes: el jugador solicita, el DM ejecuta golpe y agarre en 3D y el invitado ve el paso único en su marcador 3D tras recargar al DM. El marcador no cambia su partida local y desaparece al perder el vínculo o cerrar la sala.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
